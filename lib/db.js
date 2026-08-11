// Dexie schema _v1. Client-only — every component importing this must be
// loaded with dynamic(() => import(...), { ssr: false }).
//
// Schema changes NEVER edit version(1) — add version(2).upgrade(...) below it.

import Dexie from 'dexie';

export const db = new Dexie('smart_kirana_v1');

db.version(1).stores({
  // value fields not indexed: phone, creditLimit, lastUdhaarAt, lastPaymentAt, notes...
  customers: 'id, name, updatedAt, deleted',
  suppliers: 'id, name, updatedAt, deleted',
  // items: sellPrice, purchasePrice, stock, minStock, salesCount, unit
  items: 'id, name, salesCount, updatedAt, deleted',
  // txns: type = sale|purchase|expense|payment_in|payment_out|drawing|adjustment|close
  txns: 'id, type, day, ts, customerId, supplierId, updatedAt, deleted',
  txn_lines: 'id, txnId, itemId',
  // double-entry postings: { id, txnId, day, ts, account, dr, cr }
  ledger_entries: 'id, txnId, account, day',
  // key-value: shopProfile, schemaVersion, lastCloseDay, settings
  meta: 'key',
});

export const ACCOUNTS = {
  CASH: 'CASH',
  UPI: 'UPI',
  SALES: 'SALES',
  PURCHASES: 'PURCHASES',
  DRAWINGS: 'DRAWINGS',
  CAPITAL: 'CAPITAL',
  ADJUSTMENTS: 'ADJUSTMENTS',
  receivable: (customerId) => `RECEIVABLE:${customerId}`,
  payable: (supplierId) => `PAYABLE:${supplierId}`,
  expense: (category) => `EXPENSE:${category}`,
};

export async function getMeta(key, fallback) {
  const row = await db.meta.get(key);
  return row ? row.value : fallback;
}

export async function setMeta(key, value) {
  await db.meta.put({ key, value });
}
