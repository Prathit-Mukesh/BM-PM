import { useEffect, useState } from 'react';
import AppShell from '../AppShell';
import { db } from '../../lib/db';
import { stamp } from '../../lib/id';
import { inr, num } from '../../lib/format';
import { STR } from '../../lib/strings.hi';

// Only items the system has seen via sales/purchases. No forced catalog — ever.
export default function Stock() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null); // item being edited
  const [form, setForm] = useState({});

  async function load() {
    const all = await db.items.filter((i) => !i.deleted).toArray();
    all.sort((a, b) => {
      const aLow = a.minStock != null && (a.stock || 0) <= a.minStock ? 0 : 1;
      const bLow = b.minStock != null && (b.stock || 0) <= b.minStock ? 0 : 1;
      if (aLow !== bLow) return aLow - bLow;
      return (b.salesCount || 0) - (a.salesCount || 0);
    });
    setItems(all);
  }
  useEffect(() => { load(); }, []);

  function startEdit(it) {
    setEditing(it.id);
    setForm({
      stock: it.stock != null ? String(it.stock) : '',
      minStock: it.minStock != null ? String(it.minStock) : '',
      sellPrice: it.sellPrice != null ? String(it.sellPrice) : '',
    });
  }

  async function saveEdit(it) {
    await db.items.put(stamp({
      ...it,
      stock: form.stock === '' ? it.stock : Number(form.stock),
      minStock: form.minStock === '' ? null : Number(form.minStock),
      sellPrice: form.sellPrice === '' ? it.sellPrice : Number(form.sellPrice),
    }));
    setEditing(null);
    await load();
  }

  return (
    <AppShell title={STR.stockTitle} backTo="/">
      {items && items.length === 0 && (
        <div className="rounded-xl bg-stone-50 px-4 py-6 text-center text-stone-500">{STR.noItems}</div>
      )}
      {items && items.map((it) => {
        const low = it.minStock != null && (it.stock || 0) <= it.minStock;
        return (
          <div key={it.id}
            className={`mb-2 rounded-xl border px-4 py-3 shadow-sm ${low ? 'border-red-200 bg-red-50' : 'border-stone-200 bg-white'}`}>
            <div className="flex items-center justify-between" onClick={() => startEdit(it)}>
              <div>
                <div className="font-bold">{it.name} {low && <span className="text-red-600">· {STR.stockLow}</span>}</div>
                <div className="text-xs text-stone-500">
                  {it.sellPrice ? `${STR.sellPrice}: ${inr(it.sellPrice)}` : ''}
                  {it.purchasePrice ? ` · ${STR.purchasePrice}: ${inr(it.purchasePrice)}` : ''}
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg font-bold">{num(it.stock || 0)}</div>
                <div className="text-xs text-stone-400">{STR.inStock}</div>
              </div>
            </div>
            {editing === it.id && (
              <div className="mt-3 flex items-end gap-2 border-t border-stone-100 pt-3">
                <label className="flex-1 text-xs text-stone-500">{STR.inStock}
                  <input value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    inputMode="decimal" className="w-full rounded-lg border border-stone-300 px-2 py-1 text-base" />
                </label>
                <label className="flex-1 text-xs text-stone-500">{STR.minLevel}
                  <input value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                    inputMode="decimal" className="w-full rounded-lg border border-stone-300 px-2 py-1 text-base" />
                </label>
                <label className="flex-1 text-xs text-stone-500">{STR.sellPrice}
                  <input value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: e.target.value })}
                    inputMode="decimal" className="w-full rounded-lg border border-stone-300 px-2 py-1 text-base" />
                </label>
                <button onClick={() => saveEdit(it)} className="chip chip-on">{STR.save}</button>
              </div>
            )}
          </div>
        );
      })}
    </AppShell>
  );
}
