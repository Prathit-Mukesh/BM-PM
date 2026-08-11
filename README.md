# Smart Kirana OS — V1 (Pilot Build)

Offline-first, Hindi-first business OS for kirana shops. Six buttons, three-tap
transactions, a 60-second nightly हिसाब. Built per the master strategy document
(Phase 1: the six screens + Dexie `_v1` + `strings.hi.js` + हिसाब logic).

**Positioning promise (and it's architecturally true):**
आपकी दुकान का डेटा आपके फोन में — no login, no cloud, IndexedDB only.

## What's in V1

| Screen | Route | What it does |
|---|---|---|
| आज की दुकान | `/` | 6 big numbers (hidden behind 👁 by default), 6 buttons, backup/restore |
| बेचें | `/sell` | Favorites grid (auto-ranked by sales count), खुला बिल, नकद/UPI/उधार/मिला-जुला, वापसी |
| उधार | `/udhaar`, `/udhaar/[id]` | Khata sorted by amount, aging tints (30d/60d), ₹ आया, **one-tap wa.me reminder** |
| खरीदें | `/kharid` | Supplier + lump-sum or itemized lines (lines quietly build inventory), बाकी/चुकाया |
| खर्च | `/kharcha` | 6 chips incl. घर ले गए (posts to DRAWINGS, not expenses) |
| हिसाब | `/hisaab` | Expected-vs-actual cash close, फर्क + tappable reasons, ledger realigned to drawer |
| माल | `/maal` | Seen-items only, manual minimums, red low-stock rows |
| कमाई | `/kamai` | Monthly card: बिक्री − खरीद − खर्च = असल कमाई (labeled लगभग) |
| Setup | `/setup` | 4-step onboarding: name → opening cash → favorites → udhaar customers |

Under the hood: invisible double-entry ledger (`lib/engine.js`), Dexie `_v1`
schema with `id/updatedAt/deviceId/deleted` on every record so V1.5 sync
(last-write-wins + tombstones) costs nothing later.

## Deploy (GitHub web UI + Vercel — no terminal needed)

1. Create a new GitHub repo, upload all files via the web UI (keep the folder
   structure exactly as-is).
2. In Vercel: **Add New Project → Import** the repo. Framework auto-detects as
   Next.js. No env vars needed. Deploy.
3. Open the Vercel URL on an Android phone in Chrome → menu → **Add to Home
   screen**. That's the pilot install.
4. Later (Play Store): PWABuilder → TWA. **Generate the signing key once, back
   it up in two places, never regenerate it** (the UPSC Saathi lesson).

## Local dev (optional, if a terminal is available)

```
npm install
npm run dev
```

## TODO before Play Store (not needed for PWA pilot)

- `public/icon-192.png` and `public/icon-512.png` — export from `icon.svg`
  (any online SVG→PNG converter works). The SVG icon alone is fine for the
  Add-to-Home-screen pilot.
- Privacy policy + T&C pages (required by Play policy).

## Rules baked into this codebase

- Every user-facing string lives in `lib/strings.hi.js` — never hardcode copy.
  Marathi later = `strings.mr.js` with the same keys.
- Anything touching IndexedDB is loaded with `dynamic(..., { ssr: false })`.
- Schema changes never edit `db.version(1)` — add `version(2).upgrade(...)`.
- The UI never computes money itself — it asks `lib/engine.js`.
- Bump `CACHE` in `public/sw.js` on every release.
