import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { getMeta } from '../../lib/db';
import { homeStats } from '../../lib/engine';
import { inr } from '../../lib/format';
import { STR } from '../../lib/strings.hi';
import { exportJSON, importJSON } from '../../lib/backup';

const BUTTONS = [
  { href: '/sell', label: STR.btnSell, emoji: '🛒' },
  { href: '/udhaar', label: STR.btnUdhaar, emoji: '📒' },
  { href: '/kharid', label: STR.btnPurchase, emoji: '📦' },
  { href: '/kharcha', label: STR.btnExpense, emoji: '💸' },
  { href: '/maal', label: STR.btnStock, emoji: '🏪' },
  { href: '/hisaab', label: STR.btnHisaab, emoji: '🧮' },
];

export default function Home() {
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [shop, setShop] = useState(null);
  // numbers hidden by default — the screen faces customers
  const [show, setShow] = useState(false);

  useEffect(() => {
    (async () => {
      const profile = await getMeta('shopProfile', null);
      if (!profile) {
        router.replace('/setup');
        return;
      }
      setShop(profile);
      setStats(await homeStats());
    })();
  }, [router]);

  if (!shop) return null;

  const v = (n) => (show ? inr(n) : '••••');

  return (
    <div className="mx-auto min-h-screen max-w-md px-3 pb-8">
      <header className="flex items-center justify-between py-4">
        <div>
          <div className="text-sm text-stone-500">{STR.homeTitle}</div>
          <h1 className="text-xl font-bold">{shop.name}</h1>
        </div>
        <button onClick={() => setShow(!show)} className="chip chip-off">
          {show ? STR.hide : STR.show}
        </button>
      </header>

      {stats && (
        <div className="grid grid-cols-2 gap-2">
          <Stat label={STR.todaySales} value={v(stats.salesToday)} big />
          <Stat label={STR.todayKamai} value={v(stats.kamaiToday)} big />
          <Stat label={STR.cashInDrawer} value={v(stats.cashNow)} />
          <Stat label={STR.todayUpi} value={v(stats.upiToday)} />
          <Stat label={STR.toReceive} value={v(stats.toReceive)} tone="green" />
          <Stat label={STR.toPay} value={v(stats.toPay)} tone="red" />
        </div>
      )}

      {stats && stats.lowStock > 0 && (
        <Link href="/maal" className="mt-2 block rounded-xl bg-red-50 px-4 py-3 text-red-700">
          ⚠️ {stats.lowStock} {STR.lowStockCount}
        </Link>
      )}

      <div className="mt-4 grid grid-cols-3 gap-3">
        {BUTTONS.map((b) => (
          <Link key={b.href} href={b.href} className="big-btn">
            <span className="text-3xl">{b.emoji}</span>
            <span className="text-base font-bold">{b.label}</span>
          </Link>
        ))}
      </div>

      <Link href="/kamai" className="mt-4 block rounded-2xl border border-stone-200 bg-white px-4 py-4 text-center font-bold shadow-sm">
        📈 {STR.kamaiTitle}
      </Link>

      <BackupRow />

      <p className="mt-6 text-center text-xs text-stone-400">{STR.dataOnPhone}</p>
    </div>
  );
}

function Stat({ label, value, big, tone }) {
  const color = tone === 'green' ? 'text-green-700' : tone === 'red' ? 'text-red-700' : 'text-stone-900';
  return (
    <div className="rounded-xl border border-stone-200 bg-white px-3 py-3 shadow-sm">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`${big ? 'text-2xl' : 'text-xl'} font-bold ${color}`}>{value}</div>
    </div>
  );
}

function BackupRow() {
  const [msg, setMsg] = useState('');
  return (
    <div className="mt-4 flex gap-2">
      <button
        onClick={async () => { await exportJSON(); setMsg('✓'); }}
        className="chip chip-off flex-1"
      >
        💾 {STR.backupBtn} {msg}
      </button>
      <label className="chip chip-off flex-1 text-center">
        📂 {STR.restoreBtn}
        <input
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files && e.target.files[0];
            if (f && window.confirm('अभी का सारा डेटा हटाकर backup से वापस लाएँ?')) {
              await importJSON(f);
              window.location.reload();
            }
          }}
        />
      </label>
    </div>
  );
}
