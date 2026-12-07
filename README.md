# Riftbound Keeper

A phone-first collection tracker for Riftbound. The card catalog is a snapshot shipped with the app. Your counts and storage notes are rows in Postgres, one per account and card. Scanning compares a picture on the phone with fingerprints stored in that snapshot. It does not send the picture anywhere and it does not use a model.

## Run locally

```bash
npm install
```

Create a Postgres database (Neon’s pooled connection string is fine) and put it in `.env.local`. Do not commit that file.

```bash
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
AUTH_SECRET=
# Optional. Only set this to the exact origin in the address bar.
# AUTH_URL=http://127.0.0.1:3000
```

`AUTH_SECRET` signs the login cookie. Create one with `openssl rand -base64 32` and paste it yourself. `AUTH_URL` is optional. On Vercel, leave it unset. Locally, set it only when it is the exact origin you open: `localhost` and `127.0.0.1` are different sites to the browser, and a mismatch drops the login cookie.

```bash
npm run db:migrate
npm run dev
```

Open http://localhost:3000, create an account, and add cards from the catalog. The camera works on localhost. A phone on your Wi-Fi, using the computer’s LAN address, is not a secure page, so the camera will refuse; use the catalog there, or deploy so the phone gets HTTPS.

`npm run build` then `npm start` runs the production server.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string. Neon’s pooled URL works. |
| `AUTH_SECRET` | Yes | Auth.js secret used to sign the session cookie. |
| `AUTH_URL` | No | Public URL of the app when Auth.js should not infer the host. |

No other services, API keys, or accounts are required. The app sets `trustHost` so a Vercel deployment can sign in without `AUTH_URL`.

## Deploy on Vercel

Deploys are automatic: every push to `main` goes to production, and every other branch gets a preview.

One-time setup:

1. In Vercel, open the `riftbound-keeper` project → Settings → Git, and connect this GitHub repo. Production branch: `main`.
2. In Settings → Environment Variables, add `DATABASE_URL` and `AUTH_SECRET` for Production (and Preview if you want previews to work). Leave the values out of git.

On each deploy Vercel runs the `vercel-build` script: `npm run check`, then `npm run db:migrate` (production only), then `next build`. A failing check or migration stops the deploy, and the live site stays on the last good version. The schema is idempotent, so running it on every deploy is safe. Previews do not migrate.

Open the deployment on your phone. HTTPS is what lets the camera run.

Do not add a seed step to the build. The catalog file is already in the repo.

## Accounts and the collection

`npm run db:migrate` creates three tables from `db/schema.sql`:

- `users` — id, email, name, password hash. Auth.js uses an email and password on this table. The session is a signed cookie, not a row in an Auth.js session table.
- `collections` — `user_id`, `card_id`, `count`, `storage_note`. A missing row means you own zero copies and have no note.
- `decks` — owner, name, share link id, and the card sections as JSON.

Signing out, or using another browser, shows the same collection after you sign in again. Nothing about the collection is kept in IndexedDB.

## Backup

Backup downloads a JSON file of the signed-in account only:

```json
{
  "format": "riftbound-keeper-collection",
  "version": 1,
  "exportedAt": "2026-12-03T15:00:00.000Z",
  "cards": [{ "id": "ogn-119-298", "count": 2, "storageNote": "Binder 1" }]
}
```

The catalog is not in that file. Restore replaces that account’s rows and leaves every other account alone.

## Catalog snapshot

`data/catalog.json` is the gallery at https://playriftbound.com/en-us/card-gallery/, read from `https://riftbound.leagueoflegends.com/_next/data/{BUILD_ID}/en-us/card-gallery.json`. The build id is taken from the gallery page. Each printing is its own card. Official image URLs are stored as they are.

Refresh it with `npm run seed`. That re-downloads the gallery and the fingerprints.

## How scanning works

You line the physical card up inside the frame and take a still. The app shrinks that crop to a coarse brightness pattern (a difference hash, often called dHash) and counts how many bits differ from the same kind of pattern made earlier for each official image. The closest few printings are shown.

A card is accepted on its own only when one printing is clearly closer than the rest: at most 36 of 256 bits differ, and the next guess is at least 18 bits worse. Otherwise you pick the card. Then you choose how many copies to add.

The comparison uses the fingerprints in `data/catalog.json`. The photo is not uploaded.

If a fingerprint is missing, that printing cannot be recognized and you add it from the catalog. `npm run hashes` fills hashes from the image URLs already in the snapshot (it does not re-download the gallery). `npm run hashes -- --missing` only fills the gaps. Both commands request a 360-pixel-wide copy of the official image, then run the same hash function the phone uses. If the image host blocks the download, the metadata snapshot is still valid and manual add still works.
