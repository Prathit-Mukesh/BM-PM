import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '../AppShell';
import { db } from '../../lib/db';
import { prefixBalance } from '../../lib/engine';
import { inr, daysSince } from '../../lib/format';
import { STR } from '../../lib/strings.hi';
import { CustomerPicker } from './Sell';

// aging tint: fresh < 30d < 60d+
function agingClass(days) {
  if (days >= 60) return 'bg-red-50 border-red-200';
  if (days >= 30) return 'bg-amber-50 border-amber-200';
  return 'bg-white border-stone-200';
}

export default function UdhaarList() {
  const [rows, setRows] = useState(null);
  const [picking, setPicking] = useState(false);

  async function load() {
    const balances = await prefixBalance('RECEIVABLE:');
    const customers = await db.customers.filter((c) => !c.deleted).toArray();
    const list = customers
      .map((c) => ({ ...c, balance: balances[`RECEIVABLE:${c.id}`] || 0 }))
      .filter((c) => c.balance !== 0)
      .sort((a, b) => b.balance - a.balance);
    setRows(list);
  }

  useEffect(() => { load(); }, []);

  return (
    <AppShell title={STR.udhaarTitle} backTo="/">
      <button onClick={() => setPicking(true)} className="chip chip-on mb-3">+ {STR.newCustomer}</button>

      {rows && rows.length === 0 && (
        <div className="rounded-xl bg-green-50 px-4 py-6 text-center text-green-700">{STR.noUdhaar}</div>
      )}

      {rows && rows.map((c) => {
        const days = daysSince(c.lastUdhaarAt);
        return (
          <Link key={c.id} href={`/udhaar/${c.id}`}
            className={`mb-2 flex items-center justify-between rounded-xl border px-4 py-3 shadow-sm ${agingClass(days)}`}>
            <div>
              <div className="font-bold">{c.name}</div>
              <div className="text-xs text-stone-500">{days} {STR.daysOld}</div>
            </div>
            <div className="text-lg font-bold">{inr(c.balance)}</div>
          </Link>
        );
      })}

      {picking && (
        <CustomerPicker
          onPick={async () => { setPicking(false); await load(); }}
          onClose={() => setPicking(false)}
        />
      )}
    </AppShell>
  );
}
