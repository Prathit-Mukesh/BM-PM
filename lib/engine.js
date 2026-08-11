// L1 business engine. Every UI action posts balanced double-entry records
// to ledger_entries. The UI never computes money by itself — it asks this file.
//
// Posting rules (from the master strategy §16):
//   Cash sale ₹110        → Dr CASH 110            / Cr SALES 110
//   Udhaar sale to Ramesh → Dr RECEIVABLE:ramesh   / Cr SALES
//   Ramesh pays ₹500      → Dr CASH                / Cr RECEIVABLE:ramesh
//   Purchase on credit    → Dr PURCHASES           / Cr PAYABLE:supplier
//   घर ले गए ₹2,000       → Dr DRAWINGS            / Cr CASH   (NOT an expense)

import { db, ACCOUNTS, getMeta, setMeta } from './db';
import { stamp, uuid } from './id';
import { dayKey, monthKey } from './format';

function entry(txnId, ts, account, dr, cr) {
  return { id: uuid(), txnId, ts, day: dayKey(ts), account, dr: dr || 0, cr: cr || 0 };
}

async function postTxn(txn, entries, lines) {
  const balancedDr = entries.reduce((s, e) => s + e.dr, 0);
  const balancedCr = entries.reduce((s, e) => s + e.cr, 0);
  if (Math.round(balancedDr) !== Math.round(balancedCr)) {
    throw new Error(`Unbalanced posting: Dr ${balancedDr} != Cr ${balancedCr}`);
  }
  await db.transaction('rw', db.txns, db.txn_lines, db.ledger_entries, db.items, async () => {
    await db.txns.put(txn);
    if (lines && lines.length) await db.txn_lines.bulkPut(lines);
    await db.ledger_entries.bulkPut(entries);
  });
  return txn;
}

// ---------- SALE ----------
// pay = { cash, upi, udhaar }; sum must equal total. isReturn flips signs.
export async function recordSale({ cartLines, pay, customerId, isReturn }) {
  const ts = Date.now();
  const sign = isReturn ? -1 : 1;
  const total = cartLines.reduce((s, l) => s + l.qty * l.price, 0) * sign;
  const cash = (pay.cash || 0) * sign;
  const upi = (pay.upi || 0) * sign;
  const udhaar = (pay.udhaar || 0) * sign;

  const txn = stamp({
    type: 'sale', ts, day: dayKey(ts), total,
    cash, upi, udhaar,
    customerId: customerId || null,
    isReturn: !!isReturn,
  });

  const entries = [];
  if (cash) entries.push(entry(txn.id, ts, ACCOUNTS.CASH, Math.max(cash, 0), Math.max(-cash, 0)));
  if (upi) entries.push(entry(txn.id, ts, ACCOUNTS.UPI, Math.max(upi, 0), Math.max(-upi, 0)));
  if (udhaar && customerId) {
    const acc = ACCOUNTS.receivable(customerId);
    entries.push(entry(txn.id, ts, acc, Math.max(udhaar, 0), Math.max(-udhaar, 0)));
  }
  entries.push(entry(txn.id, ts, ACCOUNTS.SALES, Math.max(-total, 0), Math.max(total, 0)));

  const lines = cartLines.map((l) => ({
    id: uuid(), txnId: txn.id, itemId: l.itemId || null,
    name: l.name, qty: l.qty * sign, price: l.price,
  }));

  await postTxn(txn, entries, lines);

  // stock + favorites ranking + udhaar aging marker
  for (const l of cartLines) {
    if (l.itemId) {
      const item = await db.items.get(l.itemId);
      if (item) {
        await db.items.put(stamp({
          ...item,
          stock: (item.stock || 0) - l.qty * sign,
          salesCount: (item.salesCount || 0) + (isReturn ? 0 : 1),
        }));
      }
    }
  }
  if (udhaar > 0 && customerId) {
    const c = await db.customers.get(customerId);
    if (c) await db.customers.put(stamp({ ...c, lastUdhaarAt: ts }));
  }
  return txn;
}

// ---------- PURCHASE ----------
// paidCash/paidUpi now; rest goes to supplier payable.
// itemLines (optional) quietly build the inventory + purchase-price memory.
export async function recordPurchase({ supplierId, total, paidCash, paidUpi, itemLines }) {
  const ts = Date.now();
  const credit = total - (paidCash || 0) - (paidUpi || 0);
  const txn = stamp({
    type: 'purchase', ts, day: dayKey(ts), total,
    cash: -(paidCash || 0), upi: -(paidUpi || 0),
    supplierId: supplierId || null, credit,
  });

  const entries = [entry(txn.id, ts, ACCOUNTS.PURCHASES, total, 0)];
  if (paidCash) entries.push(entry(txn.id, ts, ACCOUNTS.CASH, 0, paidCash));
  if (paidUpi) entries.push(entry(txn.id, ts, ACCOUNTS.UPI, 0, paidUpi));
  if (credit > 0 && supplierId) entries.push(entry(txn.id, ts, ACCOUNTS.payable(supplierId), 0, credit));

  const lines = (itemLines || []).map((l) => ({
    id: uuid(), txnId: txn.id, itemId: l.itemId || null,
    name: l.name, qty: l.qty, price: l.price,
  }));

  await postTxn(txn, entries, lines);

  for (const l of itemLines || []) {
    let item = l.itemId ? await db.items.get(l.itemId) : null;
    if (!item && l.name) {
      item = (await db.items.where('name').equals(l.name).first()) || null;
    }
    if (item) {
      await db.items.put(stamp({
        ...item,
        stock: (item.stock || 0) + l.qty,
        purchasePrice: l.price || item.purchasePrice,
      }));
    } else if (l.name) {
      await db.items.put(stamp({
        name: l.name, sellPrice: null, purchasePrice: l.price || null,
        stock: l.qty, minStock: null, salesCount: 0,
      }));
    }
  }
  return txn;
}

// ---------- EXPENSE / DRAWING ----------
// category 'ghar' posts to DRAWINGS — that is what keeps असल कमाई honest.
export async function recordExpense({ category, amount, mode }) {
  const ts = Date.now();
  const isGhar = category === 'ghar';
  const txn = stamp({
    type: isGhar ? 'drawing' : 'expense', ts, day: dayKey(ts),
    total: amount, category, mode,
    cash: mode === 'cash' ? -amount : 0, upi: mode === 'upi' ? -amount : 0,
  });
  const drAcc = isGhar ? ACCOUNTS.DRAWINGS : ACCOUNTS.expense(category);
  const crAcc = mode === 'upi' ? ACCOUNTS.UPI : ACCOUNTS.CASH;
  await postTxn(txn, [
    entry(txn.id, ts, drAcc, amount, 0),
    entry(txn.id, ts, crAcc, 0, amount),
  ]);
  return txn;
}

// ---------- PAYMENTS ----------
export async function recordPaymentIn({ customerId, amount, mode }) {
  const ts = Date.now();
  const txn = stamp({
    type: 'payment_in', ts, day: dayKey(ts), total: amount, customerId, mode,
    cash: mode === 'cash' ? amount : 0, upi: mode === 'upi' ? amount : 0,
  });
  await postTxn(txn, [
    entry(txn.id, ts, mode === 'upi' ? ACCOUNTS.UPI : ACCOUNTS.CASH, amount, 0),
    entry(txn.id, ts, ACCOUNTS.receivable(customerId), 0, amount),
  ]);
  const c = await db.customers.get(customerId);
  if (c) await db.customers.put(stamp({ ...c, lastPaymentAt: ts }));
  return txn;
}

export async function recordPaymentOut({ supplierId, amount, mode }) {
  const ts = Date.now();
  const txn = stamp({
    type: 'payment_out', ts, day: dayKey(ts), total: amount, supplierId, mode,
    cash: mode === 'cash' ? -amount : 0, upi: mode === 'upi' ? -amount : 0,
  });
  await postTxn(txn, [
    entry(txn.id, ts, ACCOUNTS.payable(supplierId), amount, 0),
    entry(txn.id, ts, mode === 'upi' ? ACCOUNTS.UPI : ACCOUNTS.CASH, 0, amount),
  ]);
  return txn;
}

// ---------- OPENING BALANCES (onboarding) ----------
export async function recordOpeningCash(amount) {
  const ts = Date.now();
  const txn = stamp({ type: 'adjustment', ts, day: dayKey(ts), total: amount, note: 'opening_cash' });
  await postTxn(txn, [
    entry(txn.id, ts, ACCOUNTS.CASH, amount, 0),
    entry(txn.id, ts, ACCOUNTS.CAPITAL, 0, amount),
  ]);
}

export async function recordOpeningUdhaar(customerId, amount) {
  const ts = Date.now();
  const txn = stamp({ type: 'adjustment', ts, day: dayKey(ts), total: amount, customerId, note: 'opening_udhaar' });
  await postTxn(txn, [
    entry(txn.id, ts, ACCOUNTS.receivable(customerId), amount, 0),
    entry(txn.id, ts, ACCOUNTS.CAPITAL, 0, amount),
  ]);
  const c = await db.customers.get(customerId);
  if (c) await db.customers.put(stamp({ ...c, lastUdhaarAt: ts }));
}

// ---------- BALANCES ----------
export async function accountBalance(account, fromDay, toDay) {
  let coll = db.ledger_entries.where('account').equals(account);
  const rows = await coll.toArray();
  return rows
    .filter((r) => (!fromDay || r.day >= fromDay) && (!toDay || r.day <= toDay))
    .reduce((s, r) => s + r.dr - r.cr, 0);
}

// Sum of dr-cr across accounts matching a prefix, e.g. 'RECEIVABLE:'
export async function prefixBalance(prefix, fromDay, toDay) {
  const rows = await db.ledger_entries
    .filter((r) => r.account.indexOf(prefix) === 0)
    .toArray();
  const byAccount = {};
  for (const r of rows) {
    if (fromDay && r.day < fromDay) continue;
    if (toDay && r.day > toDay) continue;
    byAccount[r.account] = (byAccount[r.account] || 0) + r.dr - r.cr;
  }
  return byAccount; // { 'RECEIVABLE:<id>': balance }
}

export async function customerBalance(customerId) {
  return accountBalance(ACCOUNTS.receivable(customerId));
}

export async function supplierBalance(supplierId) {
  // payable is a credit-balance account: positive owed = cr > dr
  const bal = await accountBalance(ACCOUNTS.payable(supplierId));
  return -bal;
}

export async function expectedCashNow() {
  return accountBalance(ACCOUNTS.CASH);
}

// ---------- HOME STATS ----------
export async function homeStats() {
  const today = dayKey();
  const [salesToday, upiRows, cashNow, recv, pay, items] = await Promise.all([
    accountBalance(ACCOUNTS.SALES, today, today).then((b) => -b),
    db.ledger_entries.where('day').equals(today).toArray(),
    expectedCashNow(),
    prefixBalance('RECEIVABLE:'),
    prefixBalance('PAYABLE:'),
    db.items.filter((i) => !i.deleted).toArray(),
  ]);
  const upiToday = upiRows
    .filter((r) => r.account === ACCOUNTS.UPI)
    .reduce((s, r) => s + r.dr - r.cr, 0);
  const toReceive = Object.values(recv).filter((v) => v > 0).reduce((s, v) => s + v, 0);
  const toPay = Object.values(pay).filter((v) => v < 0).reduce((s, v) => s - v, 0);
  const lowStock = items.filter((i) => i.minStock != null && (i.stock || 0) <= i.minStock).length;

  // rough today kamai: sales − same-day purchases − same-day expenses
  const purchToday = await accountBalance(ACCOUNTS.PURCHASES, today, today);
  const expRows = upiRows.length ? await db.ledger_entries.where('day').equals(today).toArray() : [];
  const expToday = expRows
    .filter((r) => r.account.indexOf('EXPENSE:') === 0)
    .reduce((s, r) => s + r.dr - r.cr, 0);
  const kamaiToday = salesToday - purchToday - expToday;

  return { salesToday, kamaiToday, cashNow, upiToday, toReceive, toPay, lowStock };
}

// ---------- HISAAB (evening close) ----------
export async function closeDay({ actualCash, reason }) {
  const ts = Date.now();
  const expected = await expectedCashNow();
  const diff = actualCash - expected; // negative = कम है
  const txn = stamp({
    type: 'close', ts, day: dayKey(ts), total: diff,
    expected, actual: actualCash, reason: reason || null,
  });
  const entries = [];
  if (Math.round(diff) !== 0) {
    // align ledger CASH with drawer reality so tomorrow's expected stays honest
    if (diff > 0) {
      entries.push(entry(txn.id, ts, ACCOUNTS.CASH, diff, 0));
      entries.push(entry(txn.id, ts, ACCOUNTS.ADJUSTMENTS, 0, diff));
    } else {
      entries.push(entry(txn.id, ts, ACCOUNTS.ADJUSTMENTS, -diff, 0));
      entries.push(entry(txn.id, ts, ACCOUNTS.CASH, 0, -diff));
    }
  }
  await postTxn(txn, entries.length ? entries : [entry(txn.id, ts, ACCOUNTS.ADJUSTMENTS, 0, 0)], []);
  await setMeta('lastCloseDay', dayKey(ts));
  return { expected, actual: actualCash, diff };
}

export async function lastCloseDay() {
  return getMeta('lastCloseDay', null);
}

// ---------- KAMAI (monthly card) ----------
export async function monthCard(mk) {
  const from = `${mk}-01`;
  const to = `${mk}-31`;
  const rows = await db.ledger_entries.toArray();
  const inMonth = rows.filter((r) => r.day >= from && r.day <= to);
  const sum = (pred) => inMonth.filter(pred).reduce((s, r) => s + r.dr - r.cr, 0);
  const sales = -sum((r) => r.account === ACCOUNTS.SALES);
  const purchases = sum((r) => r.account === ACCOUNTS.PURCHASES);
  const expenses = sum((r) => r.account.indexOf('EXPENSE:') === 0);
  const drawings = sum((r) => r.account === ACCOUNTS.DRAWINGS);
  return { sales, purchases, expenses, drawings, kamai: sales - purchases - expenses };
}
