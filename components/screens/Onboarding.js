import { useState } from 'react';
import { useRouter } from 'next/router';
import { db, setMeta } from '../../lib/db';
import { stamp } from '../../lib/id';
import { recordOpeningCash, recordOpeningUdhaar } from '../../lib/engine';
import { STR } from '../../lib/strings.hi';

// The 10-minute Day-1 flow (§17): no OTP, no signup, no permissions.
// The shop starts working before the catalog exists.
export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [shopName, setShopName] = useState('');
  const [cash, setCash] = useState('');
  const [favs, setFavs] = useState([{ name: '', price: '' }]);
  const [udhaars, setUdhaars] = useState([{ name: '', phone: '', amount: '' }]);
  const [saving, setSaving] = useState(false);

  async function finish() {
    if (saving) return;
    setSaving(true);
    await setMeta('shopProfile', { name: shopName || 'मेरी दुकान', createdAt: Date.now() });
    if (Number(cash)) await recordOpeningCash(Number(cash));
    for (const f of favs) {
      if (f.name && Number(f.price)) {
        await db.items.put(stamp({
          name: f.name, sellPrice: Number(f.price), purchasePrice: null,
          stock: 0, minStock: null, salesCount: 0,
        }));
      }
    }
    for (const u of udhaars) {
      if (u.name && Number(u.amount)) {
        const c = stamp({ name: u.name, phone: u.phone || '', creditLimit: null });
        await db.customers.put(c);
        await recordOpeningUdhaar(c.id, Number(u.amount));
      }
    }
    router.replace('/');
  }

  const steps = [
    // 0: welcome + shop name
    <div key="0">
      <h1 className="text-2xl font-bold">{STR.obWelcome}</h1>
      <label className="mt-6 block font-medium">{STR.obShopName}</label>
      <input autoFocus value={shopName} onChange={(e) => setShopName(e.target.value)}
        placeholder="शर्मा जनरल स्टोर" className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-3 text-xl" />
      <Next onClick={() => setStep(1)} disabled={!shopName} />
    </div>,

    // 1: opening cash — seeds the हिसाब baseline
    <div key="1">
      <h1 className="text-2xl font-bold">{STR.obOpeningCash}</h1>
      <input autoFocus value={cash} onChange={(e) => setCash(e.target.value)} inputMode="decimal"
        placeholder="₹" className="mt-6 w-full rounded-xl border border-stone-300 px-3 py-4 text-center text-3xl" />
      <Next onClick={() => setStep(2)} disabled={cash === ''} />
    </div>,

    // 2: favorites
    <div key="2">
      <h1 className="text-2xl font-bold">{STR.obFavorites}</h1>
      <p className="mt-1 text-stone-500">{STR.obFavHint}</p>
      <div className="mt-4 space-y-2">
        {favs.map((f, i) => (
          <div key={i} className="flex gap-2">
            <input value={f.name} onChange={(e) => updFav(i, 'name', e.target.value)}
              placeholder="आटा 5kg" className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2" />
            <input value={f.price} onChange={(e) => updFav(i, 'price', e.target.value)}
              placeholder="₹" inputMode="decimal" className="w-24 rounded-xl border border-stone-300 px-3 py-2" />
          </div>
        ))}
      </div>
      <button onClick={() => setFavs([...favs, { name: '', price: '' }])} className="chip chip-off mt-2">{STR.add}</button>
      <Next onClick={() => setStep(3)} skip={() => setStep(3)} />
    </div>,

    // 3: udhaar customers — the hook: entering stuck money creates the itch to recover it
    <div key="3">
      <h1 className="text-2xl font-bold">{STR.obUdhaar}</h1>
      <p className="mt-1 text-stone-500">{STR.obUdhaarHint}</p>
      <div className="mt-4 space-y-2">
        {udhaars.map((u, i) => (
          <div key={i} className="flex gap-2">
            <input value={u.name} onChange={(e) => updU(i, 'name', e.target.value)}
              placeholder={STR.customerName} className="min-w-0 flex-1 rounded-xl border border-stone-300 px-2 py-2" />
            <input value={u.phone} onChange={(e) => updU(i, 'phone', e.target.value)}
              placeholder="फोन" inputMode="tel" className="w-28 rounded-xl border border-stone-300 px-2 py-2" />
            <input value={u.amount} onChange={(e) => updU(i, 'amount', e.target.value)}
              placeholder="₹" inputMode="decimal" className="w-20 rounded-xl border border-stone-300 px-2 py-2" />
          </div>
        ))}
      </div>
      <button onClick={() => setUdhaars([...udhaars, { name: '', phone: '', amount: '' }])} className="chip chip-off mt-2">{STR.add}</button>
      <button onClick={finish} disabled={saving}
        className="mt-6 w-full rounded-2xl bg-brand-600 py-4 text-xl font-bold text-white shadow disabled:opacity-40">
        {STR.obDone}
      </button>
    </div>,
  ];

  return (
    <div className="mx-auto min-h-screen max-w-md px-4 py-8">
      <div className="mb-6 flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand-600' : 'bg-stone-200'}`} />
        ))}
      </div>
      {steps[step]}
      <p className="mt-10 text-center text-xs text-stone-400">{STR.dataOnPhone}</p>
    </div>
  );

  function updFav(i, k, v) {
    setFavs((fs) => { const c = [...fs]; c[i] = { ...c[i], [k]: v }; return c; });
  }
  function updU(i, k, v) {
    setUdhaars((us) => { const c = [...us]; c[i] = { ...c[i], [k]: v }; return c; });
  }
}

function Next({ onClick, disabled, skip }) {
  return (
    <div className="mt-6 flex gap-2">
      {skip && <button onClick={skip} className="chip chip-off">{STR.obSkip}</button>}
      <button onClick={onClick} disabled={disabled}
        className="flex-1 rounded-2xl bg-brand-600 py-3 text-lg font-bold text-white shadow disabled:opacity-40">
        {STR.obNext} →
      </button>
    </div>
  );
}
