import { useState } from 'react';
import { useRouter } from 'next/router';
import AppShell, { Toast, BigSaveButton } from '../AppShell';
import { recordExpense } from '../../lib/engine';
import { STR } from '../../lib/strings.hi';

// Two taps + amount. घर ले गए posts to DRAWINGS, not expenses — that's what
// keeps असल कमाई honest (§16 of the master strategy).
const CATS = [
  { key: 'kiraya', label: STR.expKiraya, emoji: '🏠' },
  { key: 'bijli', label: STR.expBijli, emoji: '💡' },
  { key: 'staff', label: STR.expStaff, emoji: '🧑‍🔧' },
  { key: 'transport', label: STR.expTransport, emoji: '🛺' },
  { key: 'ghar', label: STR.expGhar, emoji: '🏡' },
  { key: 'other', label: STR.expOther, emoji: '📎' },
];

export default function Expense() {
  const router = useRouter();
  const [cat, setCat] = useState(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [toast, setToast] = useState('');

  async function save() {
    const amt = Number(amount);
    if (!cat || !amt) return;
    await recordExpense({ category: cat, amount: amt, mode });
    setToast(STR.expenseSaved);
    setTimeout(() => router.push('/'), 700);
  }

  return (
    <AppShell title={STR.expenseTitle} backTo="/">
      <div className="grid grid-cols-3 gap-2">
        {CATS.map((c) => (
          <button key={c.key} onClick={() => setCat(c.key)}
            className={`rounded-xl border px-2 py-4 text-center shadow-sm active:scale-95 ${
              cat === c.key ? 'border-brand-600 bg-brand-50 font-bold' : 'border-stone-200 bg-white'
            }`}>
            <div className="text-2xl">{c.emoji}</div>
            <div className="text-sm">{c.label}</div>
          </button>
        ))}
      </div>

      {cat === 'ghar' && (
        <p className="mt-2 rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-700">{STR.gharNote}</p>
      )}

      <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal"
        placeholder={STR.howMuch} className="mt-3 w-full rounded-xl border border-stone-300 px-3 py-3 text-2xl" />

      <div className="mt-2 flex gap-2">
        <button onClick={() => setMode('cash')} className={`chip ${mode === 'cash' ? 'chip-on' : 'chip-off'}`}>{STR.payCash}</button>
        <button onClick={() => setMode('upi')} className={`chip ${mode === 'upi' ? 'chip-on' : 'chip-off'}`}>{STR.payUpi}</button>
      </div>

      <BigSaveButton onClick={save} disabled={!cat || !Number(amount)} />
      <Toast msg={toast} />
    </AppShell>
  );
}
