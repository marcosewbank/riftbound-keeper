@AGENTS.md

# Riftbound Keeper

Phone-first collection tracker for the Riftbound card game. Next.js 16 App Router, React 19, Postgres (`pg`, Neon), Auth.js v5 credentials. Deployed on Vercel. README.md has setup, env vars and how scanning works.

## Docs

- `docs/features.md` — read first to find the files for a feature, instead of exploring.
- `docs/dev-guide.md` — read before adding a feature, a table or a route.
- Never read `data/catalog.json` whole.

## Commands

- `npm run dev` — local server (http://localhost:3000; camera works only on localhost or HTTPS)
- `npm run check` — self-check (plain asserts in `scripts/self-check.ts`). No test framework; add new checks there.
- `npx tsc --noEmit` and `npm run lint` — typecheck and lint
- `npm run db:migrate` — applies `db/schema.sql` (idempotent, `CREATE ... IF NOT EXISTS`)
- `npm run seed` / `npm run hashes` — refresh `data/catalog.json` from the official gallery. Rarely needed.

Before calling work done: `npx tsc --noEmit && npm run lint && npm run check`.

## Layout

- `src/app/` — routes; server actions in `src/app/actions/`. Pages are thin: they load data and render one screen component.
- `src/components/` — one screen component per route (`*Screen.tsx`, `*Home.tsx`, `DeckBoard.tsx`), all client components.
- `src/lib/` — pure logic (`deck.ts`, `match.ts`, `dhash.ts`, `collection-filters.ts`) kept apart from DB access (`*-store.ts`, `db.ts`, `users.ts`).
- `data/catalog.json` — bundled card catalog plus dHash fingerprints. Import it through `src/lib/catalog.ts`. Never fetch the catalog at runtime.

## Conventions

- Auth: `auth()` from `@/auth` in pages and actions. Route gating lives in `src/lib/access.ts` (used by `src/proxy.ts`); a new public route must be added there and covered in self-check.
- Server actions return `ActionResult<T>` (`{ ok: true, data } | { ok: false, message }`). They never throw to the client, and they always re-check the session and ownership.
- DB errors go through `databaseMessage()` in `src/lib/db.ts` for user-facing text.
- Schema changes: edit `db/schema.sql` only, additive and idempotent (`IF NOT EXISTS`). There are no migration files; production runs the whole schema on every deploy.
- Scanning stays on-device: no uploading photos, no ML models, no external APIs.
- Phone-first UI: plain CSS in `src/app/globals.css`, no CSS framework. Anything that shows on hover must also work on touch (`@media (hover: none)`).
- Don't add dependencies without a clear need; prefer native platform features.
- User-facing text: short plain sentences ("That deck is not on this account.").
- Commit messages: one imperative sentence ending in a period, e.g. "Keep the quantity field inside the card overlay."

## Deploy

Pushing to `main` deploys to production through Vercel's Git integration. The `vercel-build` script runs `npm run check`, runs `db:migrate` (production only), then `next build`, so a failing check or migration stops the deploy. Preview deployments do not migrate. Vercel env vars: `DATABASE_URL`, `AUTH_SECRET`. Never commit `.env*`.
