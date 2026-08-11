import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import AppShell, { BigSaveButton } from '../AppShell';
import { expectedCashNow, closeDay, lastCloseDay } from '../../lib/engine';
import { inr, dayKey } from '../../lib/format';
import { STR } from '../../lib/strings.hi';

// The evening ritual, compressed to 60 seconds. This screen is the retention engine.
export default function Hisaab() {
  const router = useRouter();
  const [expected, setExpected] = useState(null);
  const [actual, setActual] = useState('');
  const [step, setStep] = useState('count'); // count | diff | done
  const [result, setResult] = useState(null);
  const [closedToday, setClosedToday] = useState(false);

  useEffect(() => {
    (async () => {
      setExpected(await expectedCashNow());
      setClosedToday((await lastCloseDay()) === dayKey());
    })();
  }, []);

  const diff = expected != null && actual !== '' ? Number(actual) - expected : null;

  function check() {
    if (actual === '') return;
    if (Math.round(diff) === 0) {
      finish(null);
    } else {
      setStep('diff');
    }
  }

  async function finish(reason) {
    const r = await closeDay({ actualCash: Number(actual), reason });
    setResult(r);
    setStep('done');
  }

  if (expected == null) return <AppShell title={STR.hisaabTitle} backTo="/" />;

  return (
    <AppShell title={STR.hisaabTitle} backTo="/">
      {closedToday && step === 'count' && (
        <div className="mb-3 rounded-xl bg-green-50 px-4 py-3 text-green-700">
          ✓ {STR.alreadyClosed} — {STR.closeAgain}?
        </div>
      )}

      {step === 'count' && (
        <>
          <div className="rounded-2xl border border-stone-200 bg-white p-5 text-center shadow-sm">
            <div className="text-sm text-stone-500">{STR.shouldBeInDrawer}</div>
            <div className="text-4xl font-bold">{inr(expected)}</div>
          </div>
          <div className="mt-4">
            <label className="mb-1 block font-medium">{STR.countAndEnter}</label>
            <input autoFocus value={actual} onChange={(e) => setActual(e.target.value)} inputMode="decimal"
              placeholder="₹" className="w-full rounded-xl border border-stone-300 px-3 py-4 text-center text-3xl" />
          </div>
          <BigSaveButton onClick={check} disabled={actual === ''} label="मिलाओ" />
        </>
      )}

      {step === 'diff' && (
        <>
          <div className={`rounded-2xl p-5 text-center ${diff < 0 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
            <div className="text-3xl font-bold">{inr(Math.abs(diff))} {STR.diff}</div>
            <div className="mt-1">{diff < 0 ? STR.diffLess : STR.diffMore}</div>
          </div>
          <div className="mt-4 space-y-2">
            {[
              ['forgot_expense', STR.reasonForgotExpense],
              ['udhaar_sale', STR.reasonUdhaarSale],
              ['tomorrow', STR.reasonTomorrow],
            ].map(([k, label]) => (
              <button key={k} onClick={() => finish(k)}
                className="block w-full rounded-xl border border-stone-200 bg-white px-4 py-4 text-left font-medium shadow-sm active:scale-[.98]">
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 'done' && result && (
        <div className="rounded-2xl bg-green-50 p-6 text-center">
          <div className="text-4xl">✅</div>
          <div className="mt-2 text-xl font-bold text-green-700">
            {Math.round(result.diff) === 0 ? STR.matched : STR.hisaabDone}
          </div>
          <button onClick={() => router.push('/')}
            className="mt-4 w-full rounded-2xl bg-brand-600 py-3 text-lg font-bold text-white">
            {STR.homeTitle} →
          </button>
        </div>
      )}
    </AppShell>
  );
}
