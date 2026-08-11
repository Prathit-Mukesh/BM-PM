import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import AppShell, { Toast, BigSaveButton } from '../AppShell';
import { db, getMeta } from '../../lib/db';
import { customerBalance, recordPaymentIn } from '../../lib/engine';
import { inr, hindiDate } from '../../lib/format';
import { STR } from '../../lib/strings.hi';
import { stamp } from '../../lib/id';

export default function UdhaarCustomer() {
  const router = useRouter();
  const { id } = router.query;
  const [c, setC] = useState(null);
  const [balance, setBalance] = useState(0);
  const [timeline, setTimeline] = useState([]);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [toast, setToast] = useState('');
  const [editPhone, setEditPhone] = useState(false);
  const [phone, setPhone] = useState('');

  async function load() {
    if (!id) return;
    const cust = await db.customers.get(id);
    setC(cust);
    setPhone((cust && cust.phone) || '');
    setBalance(await customerBalance(id));
    const txns = await db.txns.where('customerId').equals(id).toArray();
    txns.sort((a, b) => b.ts - a.ts);
    setTimeline(txns.filter((t) => !t.deleted).slice(0, 30));
  }

  useEffect(() => { load(); }, [id]);

  async function savePayment() {
    const amt = Number(amount);
    if (!amt) return;
    await recordPaymentIn({ customerId: id, amount: amt, mode });
    setPaying(false); setAmount('');
    setToast(STR.paymentSaved);
    setTimeout(() => setToast(''), 1200);
    await load();
  }

  // The UPI moment: one tap → polite Hindi reminder from the owner's own number.
  async function remind() {
    if (!phone) { setEditPhone(true); setToast(STR.noPhone); setTimeout(() => setToast(''), 2000); return; }
    const shop = await getMeta('shopProfile', { name: 'हमारी दुकान' });
    const msg = STR.reminderMsg(shop.name, c.name, inr(balance));
    const digits = phone.replace(/\D/g, '');
    const full = digits.length === 10 ? `91${digits}` : digits;
    window.open(`https://wa.me/${full}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function savePhone() {
    await db.customers.put(stamp({ ...c, phone }));
    setEditPhone(false);
    await load();
  }

  if (!c) return <AppShell title="…" backTo="/udhaar" />;

  return (
    <AppShell title={c.name} backTo="/udhaar">
      <div className="rounded-2xl border border-stone-200 bg-white p-4 text-center shadow-sm">
        <div className="text-sm text-stone-500">{STR.balance}</div>
        <div className="text-4xl font-bold">{inr(balance)}</div>
        {c.lastPaymentAt && (
          <div className="mt-1 text-xs text-stone-400">{STR.lastPayment}: {hindiDate(c.lastPaymentAt)}</div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setPaying(true)}
          className="rounded-2xl bg-green-600 py-4 text-lg font-bold text-white shadow active:scale-95">
          ₹ आया
        </button>
        <button onClick={remind}
          className="rounded-2xl bg-emerald-500 py-4 text-lg font-bold text-white shadow active:scale-95">
          🟢 {STR.remindWhatsApp}
        </button>
      </div>

      <button onClick={() => setEditPhone(!editPhone)} className="mt-2 text-sm text-stone-500 underline">
        📱 {c.phone || STR.customerPhone}
      </button>
      {editPhone && (
        <div className="mt-1 flex gap-2">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel"
            placeholder={STR.customerPhone} className="flex-1 rounded-xl border border-stone-300 px-3 py-2" />
          <button onClick={savePhone} className="chip chip-on">{STR.save}</button>
        </div>
      )}

      {paying && (
        <div className="mt-3 rounded-2xl border border-green-200 bg-green-50 p-4">
          <div className="mb-2 font-bold">{STR.howMuchCame}</div>
          <input autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal"
            placeholder="₹" className="w-full rounded-xl border border-stone-300 px-3 py-3 text-2xl" />
          <div className="mt-2 flex gap-2">
            <button onClick={() => setMode('cash')} className={`chip ${mode === 'cash' ? 'chip-on' : 'chip-off'}`}>{STR.payCash}</button>
            <button onClick={() => setMode('upi')} className={`chip ${mode === 'upi' ? 'chip-on' : 'chip-off'}`}>{STR.payUpi}</button>
          </div>
          <BigSaveButton onClick={savePayment} disabled={!Number(amount)} />
        </div>
      )}

      <div className="mt-4">
        {timeline.map((t) => (
          <div key={t.id} className="flex justify-between border-b border-stone-100 py-2 text-sm">
            <span>
              {hindiDate(t.ts)} · {t.type === 'payment_in' ? '₹ आया' : t.type === 'sale' ? (t.udhaar ? 'उधार बिक्री' : 'बिक्री') : t.note === 'opening_udhaar' ? 'पुराना बाकी' : t.type}
            </span>
            <span className={`font-bold ${t.type === 'payment_in' ? 'text-green-700' : ''}`}>{inr(t.total)}</span>
          </div>
        ))}
      </div>
      <Toast msg={toast} />
    </AppShell>
  );
}
