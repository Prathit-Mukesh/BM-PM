// Indian number formatting everywhere: ₹1,23,456 style.

const nf = typeof Intl !== 'undefined'
  ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
  : null;

export function inr(n) {
  const v = Math.round(Number(n) || 0);
  const s = nf ? nf.format(Math.abs(v)) : String(Math.abs(v));
  return (v < 0 ? '−₹' : '₹') + s;
}

export function num(n) {
  const v = Math.round(Number(n) || 0);
  return nf ? nf.format(v) : String(v);
}

// Local calendar date as YYYY-MM-DD (never UTC — shop days are local days)
export function dayKey(ts) {
  const d = ts ? new Date(ts) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function monthKey(ts) {
  return dayKey(ts).slice(0, 7); // YYYY-MM
}

export function prevMonthKey(mk) {
  const [y, m] = mk.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return monthKey(d.getTime());
}

export function daysSince(ts) {
  if (!ts) return 0;
  return Math.floor((Date.now() - ts) / 86400000);
}

export function hindiDate(ts) {
  const d = new Date(ts);
  const months = ['जन', 'फर', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
}
