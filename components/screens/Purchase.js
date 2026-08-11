import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import AppShell, { Toast, BigSaveButton } from '../AppShell';
import { db } from '../../lib/db';
import { stamp } from '../../lib/id';
import { recordPurchase, recordPaymentOut, prefixBalance } from '../../lib/engine';
import { inr } from '../../lib/format';
import { STR } from '../../lib/strings.hi';

export default function Purchase() {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState([]);
  const [dues, setDues] = useState({});
  const [supplier, setSupplier] = useState(null);
  const [newName, setNewName] = useState('');
  const [mode, setMode] = useState('lump'); // lump | items
  const [lump, setLump] = useState('');
  const [lines, setLines] = useState([{ name: '', qty: '', price: '' }]);
  const [payState, setPayState] = useState('credit'); // credit | cash | upi
  const [toast, setToast] = useState('');
  const [payingDue, setPayingDue] = useState(false);
  const [dueAmt, setDueAmt] = useState('');

  async function load() {
    const all = await db.suppliers.filter((s) => !s.deleted).toArray();
    setSuppliers(all);
    const bal = await prefixBalance('PAYABLE:');
    const map = {};
    for (const s of all) map[s.id] = -(bal[`PAYABLE:${s.id}`] || 0);
    setDues(map);
  }
  useEffect(() => { load(); }, []);

  async function addSupplier() {
    if (!newName) return;
    const s = stamp({ name: newName, phone: '' });
    await db.suppliers.put(s);
    setNewName('');
    setSupplier(s);
    await load();
  }

  const itemTotal = lines.reduce((s, l) => s + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
  const total = mode === 'lump' ? Number(lump) || 0 : itemTotal;

  async function save() {
    if (!total) return;
    const itemLines = mode === 'items'
      ? lines.filter((l) => l.name && Number(l.qty) && Number(l.price))
          .map((l) => ({ name: l.name, qty: Number(l.qty), price: Number(l.price) }))
      : [];
    await recordPurchase({
      supplierId: supplier ? supplier.id : null,
      total,
      paidCash: payState === 'cash' ? total : 0,
      paidUpi: payState === 'upi' ? total : 0,
      itemLines,
    });
    setToast(STR.purchaseSaved);
    setTimeout(() => router.push('/'), 700);
  }

  async function payDue() {
    const amt = Number(dueAmt);
    if (!amt || !supplier) return;
    await recordPaymentOut({ supplierId: supplier.id, amount: amt, mode: 'cash' });
    setPayingDue(false); setDueAmt('');
    setToast(STR.paymentSaved);
    setTimeout(() => setToast(''), 1200);
    await load();
  }

  return (
    <AppShell title={STR.purchaseTitle} backTo="/">
      {/* supplier picker */}
      <div className="flex flex-wrap gap-2">
        {suppliers.map((s) => (
          <button key={s.id} onClick={() => setSupplier(s)}
            className={`chip ${supplier && supplier.id === s.id ? 'chip-on' : 'chip-off'}`}>
            {s.name}{dues[s.id] > 0 ? ` · ${inr(dues[s.id])}` : ''}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input value={newName} onChange={(e) => setNewName(e.target.value)}
          placeholder={STR.supplierName} className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2" />
        <button onClick={addSupplier} className="chip chip-off">+ {STR.newSupplier}</button>
      </div>

      {supplier && dues[supplier.id] > 0 && (
        <div className="mt-2 rounded-xl bg-red-50 px-4 py-2 text-red-700">
          {supplier.name} — {STR.supplierDue}: <b>{inr(dues[supplier.id])}</b>{' '}
          <button onClick={() => setPayingDue(true)} className="underline">{STR.payToSupplier}</button>
          {payingDue && (
            <div className="mt-2 flex gap-2">
              <input value={dueAmt} onChange={(e) => setDueAmt(e.target.value)} inputMode="decimal"
                placeholder="₹" className="w-28 rounded-xl border border-stone-300 px-3 py-2 text-stone-900" />
              <button onClick={payDue} className="chip chip-on">{STR.save}</button>
            </div>
          )}
        </div>
      )}

      {/* lump vs itemized */}
      <div className="mt-4 flex gap-2">
        <button onClick={() => setMode('lump')} className={`chip ${mode === 'lump' ? 'chip-on' : 'chip-off'}`}>{STR.lumpSum}</button>
        <button onClick={() => setMode('items')} className={`chip ${mode === 'items' ? 'chip-on' : 'chip-off'}`}>{STR.withItems}</button>
      </div>

      {mode === 'lump' ? (
        <input value={lump} onChange={(e) => setLump(e.target.value)} inputMode="decimal"
          placeholder="₹ कुल" className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3 text-2xl" />
      ) : (
        <div className="mt-2 space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <input value={l.name} onChange={(e) => upd(i, 'name', e.target.value)}
                placeholder="सामान" className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2" />
              <input value={l.qty} onChange={(e) => upd(i, 'qty', e.target.value)}
                placeholder={STR.qty} inputMode="decimal" className="w-16 rounded-xl border border-stone-300 px-2 py-2" />
              <input value={l.price} onChange={(e) => upd(i, 'price', e.target.value)}
                placeholder={STR.atPrice} inputMode="decimal" className="w-20 rounded-xl border border-stone-300 px-2 py-2" />
            </div>
          ))}
          <button onClick={() => setLines([...lines, { name: '', qty: '', price: '' }])} className="chip chip-off">{STR.add}</button>
          <div className="text-right font-bold">{STR.total}: {inr(itemTotal)}</div>
        </div>
      )}

      {/* paid or credit */}
      <div className="mt-3 flex gap-2">
        <button onClick={() => setPayState('credit')} className={`chip ${payState === 'credit' ? 'chip-on' : 'chip-off'}`}>{STR.onCredit}</button>
        <button onClick={() => setPayState('cash')} className={`chip ${payState === 'cash' ? 'chip-on' : 'chip-off'}`}>{STR.paidNow} ({STR.payCash})</button>
        <button onClick={() => setPayState('upi')} className={`chip ${payState === 'upi' ? 'chip-on' : 'chip-off'}`}>{STR.paidNow} (UPI)</button>
      </div>

      <BigSaveButton onClick={save} disabled={!total || (payState === 'credit' && !supplier)} />
      {payState === 'credit' && !supplier && (
        <p className="mt-1 text-center text-sm text-stone-500">बाकी रखने के लिए पहले सप्लायर चुनो</p>
      )}
      <Toast msg={toast} />
    </AppShell>
  );

  function upd(i, k, v) {
    setLines((ls) => { const c = [...ls]; c[i] = { ...c[i], [k]: v }; return c; });
  }
}
