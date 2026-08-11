import { useRouter } from 'next/router';
import { STR } from '../lib/strings.hi';

export default function AppShell({ title, children, backTo }) {
  const router = useRouter();
  return (
    <div className="mx-auto min-h-screen max-w-md pb-8">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-brand-600 px-4 py-3 text-white shadow">
        {backTo !== null && (
          <button
            onClick={() => (backTo ? router.push(backTo) : router.back())}
            className="rounded-lg px-2 py-1 text-lg active:bg-brand-700"
            aria-label={STR.back}
          >
            ←
          </button>
        )}
        <h1 className="text-lg font-bold">{title}</h1>
      </header>
      <main className="px-3 pt-3">{children}</main>
    </div>
  );
}

export function Toast({ msg }) {
  if (!msg) return null;
  return (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900 px-5 py-2 text-white shadow-lg">
      {msg}
    </div>
  );
}

export function BigSaveButton({ onClick, disabled, label }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="mt-4 w-full rounded-2xl bg-brand-600 py-4 text-xl font-bold text-white shadow disabled:opacity-40 active:scale-[.98]"
    >
      {label || STR.save}
    </button>
  );
}
