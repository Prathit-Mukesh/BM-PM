import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import AppShell, { Toast, BigSaveButton } from '../AppShell';
import { db } from '../../lib/db';
import { stamp } from '../../lib/id';
import { recordSale, customerBalance } from '../../lib/engine';
import { inr } from '../../lib/format';
import { STR } from '../../lib/strings.hi';

export default function Sell() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState([]); // {itemId, name, qty, price}
  const [pay, setPay] = useState('cash'); // cash | upi | udhaar | mixed
  const [mixed, setMixed] = useState({ cash: '', upi: '', udhaar: '' });
  const [customer, setCustomer] = useState(null);
  const [pickCustomer, setPickCustomer] = useState(false);
  const [isReturn, setIsReturn] = useState(false);
  const [open, setOpen] = useState({ name: '', price: '' });
  const [toast, setToast] = useState('');
  const [limitWarn, setLimitWarn] = useState(false);

  useEffect(() => {
    db.items.filter((i) => !i.deleted).toArray().then((all) => {
      all.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
      setItems(all.slice(0, 24));
    });
  }, []);

  const total = cart.reduce((s, l) => s + l.qty * l.price, 0);

  function addItem(item) {
    setCart((c) => {
      const i = c.findIndex((l) => l.itemId === item.id);
      if (i >= 0) {
        const copy = [...c];
        copy[i] = { ...copy[i], qty: copy[i].qty + 1 };
        return copy;
      }
      return [...c, { itemId: item.id, name: item.name, qty: 1, price: item.sellPrice || 0 }];
    });
  }

  function bumpQty(idx, d) {
    setCart((c) => {
      const copy = [...c];
      const q = copy[idx].qty + d;
      if (q <= 0) copy.splice(idx, 1);
      else copy[idx] = { ...copy[idx], qty: q };
      return copy;
    });
  }

  function addOpenLine() {
    const price = Number(open.price);
    if (!price) return;
    setCart((c) => [...c, { itemId: null, name: open.name || STR.openBill, qty: 1, price }]);
    setOpen({ name: '', price: '' });
  }

  async function chooseCustomer(c) {
    setCustomer(c);
    setPickCustomer(false);
    if (c.creditLimit) {
      const bal = await customerBalance(c.id);
      setLimitWarn(bal + total > c.creditLimit);
    } else setLimitWarn(false);
  }

  async function save() {
    if (!cart.length) { setToast(STR.emptyBill); setTimeout(() => setToast(''), 1500); return; }
    let payObj;
    if (pay === 'mixed') {
      payObj = { cash: Number(mixed.cash) || 0, upi: Number(mixed.upi) || 0, udhaar: Number(mixed.udhaar) || 0 };
      const sum = payObj.cash + payObj.upi + payObj.udhaar;
      if (Math.round(sum) !== Math.round(total)) {
        setToast(`कुल ${inr(total)} — बँटवारा ${inr(sum)} — बराबर करो`);
        setTimeout(() => setToast(''), 2500);
        return;
      }
    } else {
      payObj = { cash: 0, upi: 0, udhaar: 0 };
      payObj[pay] = total;
    }
    if (payObj.udhaar > 0 && !customer) { setPickCustomer(true); return; }
    await recordSale({ cartLines: cart, pay: payObj, customerId: customer ? customer.id : null, isReturn });
    setToast(STR.saleSaved);
    setTimeout(() => router.push('/'), 700);
  }

  const needsCustomer = pay === 'udhaar' || (pay === 'mixed' && Number(mixed.udhaar) > 0);

  return (
    <AppShell title={STR.sellTitle} backTo="/">
      {/* favorites grid — a favorite cash sale is 3 taps: item → नकद → लिख लो */}
      <div className="grid grid-cols-3 gap-2">
        {items.map((it) => (
          <button key={it.id} onClick={() => addItem(it)}
            className="rounded-xl border border-stone-200 bg-white px-2 py-3 text-center shadow-sm active:scale-95">
            <div className="truncate text-sm font-bold">{it.name}</div>
            <div className="text-xs text-stone-500">{it.sellPrice ? inr(it.sellPrice) : '—'}</div>
          </button>
        ))}
      </div>

      {/* खुला बिल — money first, catalog second */}
      <div className="mt-3 flex gap-2">
        <input value={open.name} onChange={(e) => setOpen({ ...open, name: e.target.value })}
          placeholder={STR.itemNameOptional} className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2" />
        <input value={open.price} onChange={(e) => setOpen({ ...open, price: e.target.value })}
          placeholder="₹" inputMode="decimal" className="w-24 rounded-xl border border-stone-300 px-3 py-2" />
        <button onClick={addOpenLine} className="chip chip-on">{STR.add}</button>
      </div>

      {/* cart */}
      {cart.length > 0 && (
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-3 shadow-sm">
          {cart.map((l, i) => (
            <div key={i} className="flex items-center justify-between border-b border-stone-100 py-2 last:border-0">
              <div className="min-w-0 flex-1 truncate font-medium">{l.name}</div>
              <div className="flex items-center gap-2">
                <button onClick={() => bumpQty(i, -1)} className="h-8 w-8 rounded-full bg-stone-100 font-bold">−</button>
                <span className="w-6 text-center font-bold">{l.qty}</span>
                <button onClick={() => bumpQty(i, 1)} className="h-8 w-8 rounded-full bg-stone-100 font-bold">+</button>
                <span className="w-20 text-right font-bold">{inr(l.qty * l.price)}</span>
              </div>
            </div>
          ))}
          <div className="flex justify-between pt-2 text-lg font-bold">
            <span>{STR.total}</span><span>{inr(total)}</span>
          </div>
        </div>
      )}

      {/* payment chips */}
      <div className="mt-3 flex flex-wrap gap-2">
        {[['cash', STR.payCash], ['upi', STR.payUpi], ['udhaar', STR.payUdhaar], ['mixed', STR.payMixed]].map(([k, label]) => (
          <button key={k} onClick={() => { setPay(k); if (k === 'udhaar') setPickCustomer(true); }}
            className={`chip ${pay === k ? (k === 'udhaar' && limitWarn ? 'bg-amber-500 border-amber-500 text-white' : 'chip-on') : 'chip-off'}`}>
            {label}
          </button>
        ))}
        <button onClick={() => setIsReturn(!isReturn)}
          className={`chip ${isReturn ? 'bg-stone-700 border-stone-700 text-white' : 'chip-off'}`}>
          ↩️ {STR.vapsi}
        </button>
      </div>

      {pay === 'mixed' && (
        <div className="mt-2 flex gap-2">
          {[['cash', STR.payCash], ['upi', STR.payUpi], ['udhaar', STR.payUdhaar]].map(([k, label]) => (
            <label key={k} className="flex-1">
              <span className="text-xs text-stone-500">{label}</span>
              <input value={mixed[k]} onChange={(e) => setMixed({ ...mixed, [k]: e.target.value })}
                inputMode="decimal" placeholder="0" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
            </label>
          ))}
        </div>
      )}

      {needsCustomer && customer && (
        <div className="mt-2 rounded-xl bg-brand-50 px-4 py-2">
          {STR.payUdhaar}: <b>{customer.name}</b>{' '}
          <button onClick={() => setPickCustomer(true)} className="text-brand-600 underline">बदलो</button>
          {limitWarn && <div className="text-sm text-amber-700">⚠️ {STR.udhaarLimitWarn}</div>}
        </div>
      )}

      <BigSaveButton onClick={save} disabled={!cart.length || (needsCustomer && !customer && !pickCustomer)} />

      {pickCustomer && <CustomerPicker onPick={chooseCustomer} onClose={() => setPickCustomer(false)} />}
      <Toast msg={toast} />
    </AppShell>
  );
}

export function CustomerPicker({ onPick, onClose }) {
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '' });

  useEffect(() => {
    db.customers.filter((c) => !c.deleted).toArray().then((all) => {
      all.sort((a, b) => (b.lastUdhaarAt || 0) - (a.lastUdhaarAt || 0));
      setCustomers(all);
    });
  }, []);

  const shown = customers.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  async function addNew() {
    if (!form.name) return;
    const c = stamp({ name: form.name, phone: form.phone || '', creditLimit: null });
    await db.customers.put(c);
    onPick(c);
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/40" onClick={onClose}>
      <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="mb-2 text-lg font-bold">{STR.whoseUdhaar}</h2>
        {!adding ? (
          <>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={STR.customerName}
              className="mb-2 w-full rounded-xl border border-stone-300 px-3 py-2" />
            <button onClick={() => setAdding(true)} className="chip chip-on mb-2">+ {STR.newCustomer}</button>
            {shown.map((c) => (
              <button key={c.id} onClick={() => onPick(c)}
                className="block w-full border-b border-stone-100 py-3 text-left font-medium">
                {c.name} {c.phone && <span className="text-xs text-stone-400">· {c.phone}</span>}
              </button>
            ))}
          </>
        ) : (
          <div className="space-y-2">
            <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={STR.customerName} className="w-full rounded-xl border border-stone-300 px-3 py-2" />
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder={STR.customerPhone} inputMode="tel" className="w-full rounded-xl border border-stone-300 px-3 py-2" />
            <BigSaveButton onClick={addNew} disabled={!form.name} />
          </div>
        )}
      </div>
    </div>
  );
}
