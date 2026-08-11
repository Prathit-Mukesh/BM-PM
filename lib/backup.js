// Backup ladder rung 1: full JSON export the owner can WhatsApp to himself.
// "अपने डेटा की कॉपी खुद को WhatsApp करो" — crude, zero infra, instantly understood.

import { db } from './db';

const TABLES = ['customers', 'suppliers', 'items', 'txns', 'txn_lines', 'ledger_entries', 'meta'];

export async function exportJSON() {
  const out = { app: 'smart-kirana-os', schema: 1, exportedAt: new Date().toISOString() };
  for (const t of TABLES) {
    out[t] = await db.table(t).toArray();
  }
  const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
  const name = `kirana-backup-${out.exportedAt.slice(0, 10)}.json`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function importJSON(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (data.app !== 'smart-kirana-os') throw new Error('यह backup फाइल नहीं है');
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      if (Array.isArray(data[t])) {
        await db.table(t).clear();
        await db.table(t).bulkPut(data[t]);
      }
    }
  });
}
