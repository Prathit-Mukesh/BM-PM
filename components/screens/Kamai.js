import { useEffect, useState } from 'react';
import AppShell from '../AppShell';
import { monthCard } from '../../lib/engine';
import { inr, monthKey, prevMonthKey } from '../../lib/format';
import { STR } from '../../lib/strings.hi';

// One card: बिक्री − माल की खरीद − दुकान खर्च = असल कमाई (लगभग).
// Sentences, not charts — a philosophy decision, not a limitation.
export default function Kamai() {
  const [cur, setCur] = useState(null);
  const [prev, setPrev] = useState(null);

  useEffect(() => {
    const mk = monthKey();
    monthCard(mk).then(setCur);
    monthCard(prevMonthKey(mk)).then(setPrev);
  }, []);

  if (!cur) return <AppShell title={STR.kamaiTitle} backTo="/" />;

  const delta = prev ? cur.kamai - prev.kamai : null;

  return (
    <AppShell title={STR.kamaiTitle} backTo="/">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <Row label={STR.sales} value={inr(cur.sales)} />
        <Row label={`− ${STR.goodsCost}`} value={inr(cur.purchases)} />
        <Row label={`− ${STR.shopExpense}`} value={inr(cur.expenses)} />
        <div className="my-3 border-t-2 border-stone-300" />
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold">{STR.realKamai}</span>
          <span className={`text-3xl font-bold ${cur.kamai >= 0 ? 'text-green-700' : 'text-red-700'}`}>
            {inr(cur.kamai)}
          </span>
        </div>
      </div>

      {prev && prev.sales > 0 && (
        <p className="mt-3 rounded-xl bg-brand-50 px-4 py-3 font-medium text-brand-700">
          {STR.vsLastMonth(Math.round(delta))}
        </p>
      )}

      {cur.drawings > 0 && (
        <p className="mt-2 rounded-xl bg-stone-50 px-4 py-3 text-stone-600">
          🏡 {STR.gharTaken}: <b>{inr(cur.drawings)}</b>
        </p>
      )}

      <p className="mt-4 text-center text-xs text-stone-400">{STR.approxNote}</p>
    </AppShell>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between py-1">
      <span className="text-stone-600">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
