# Developer guide

Rules are in `CLAUDE.md`. File locations are in `features.md`.

## Add a feature

Skip the steps the feature does not need.

1. **Table**: add `CREATE TABLE IF NOT EXISTS` (or `ADD COLUMN IF NOT EXISTS`) to `db/schema.sql`, then `npm run db:migrate`.
2. **Logic**: pure functions in `src/lib/<name>.ts`. Add asserts to `scripts/self-check.ts` and call them from the block at the bottom.
3. **Store**: SQL in `src/lib/<name>-store.ts`. Filter by the owner id in the query. Wrap errors with `databaseMessage()`. Copy `src/lib/deck-store.ts`.
4. **Action**: `src/app/actions/<name>.ts` with `"use server"`. Check the session, validate input, return `ActionResult<T>`. Copy `src/app/actions/decks.ts`.
5. **Screen**: client component in `src/components/<Name>Screen.tsx`, starting with `PageHeader`.
6. **Page**: thin `src/app/<route>/page.tsx` with `metadata`. A page that calls `auth()` also exports `instant = false`. Read the Next.js docs named in `AGENTS.md` first.
7. **Access**: routes need sign-in by default. A public one goes in `src/lib/access.ts` and in self-check.
8. **Nav and styles**: tab in `src/components/Nav.tsx`, classes in `src/app/globals.css`.
9. **Map**: add the new files to `docs/features.md`.
10. `npx tsc --noEmit && npm run lint && npm run check`

## Data

| Table | Key | Notes |
| --- | --- | --- |
| `users` | `id` | email (unique, lowercased), name, bcrypt hash. Sessions are JWT cookies, no session table. |
| `collections` | `user_id`, `card_id` | `count`, `storage_note`. Count 0 with an empty note deletes the row. |
| `decks` | `id` | `owner_id`, `share_id` (public link), `sections` JSONB. Always read through `normalizeSections()`. |

`card_id` has no foreign key: cards live in `data/catalog.json`, not in the database.

## Catalog

Never read `data/catalog.json` whole (1.2 MB, about 1400 cards). The shape is `CatalogFile` and `Card` in `src/lib/types.ts`. To see one card:

```bash
node -e 'console.log(require("./data/catalog.json").cards[0])'
```

Card ids look like `ogn-119-298`. Each printing is its own card; decks match printings of one card with `identityKey()`.

## Traps

- `ActionResult<T>` is declared in both `src/app/actions/collection.ts` and `src/app/actions/decks.ts`.
- The `pg` pool has `max: 1`. Inside `withTransaction`, use the given `client`; `query()` there waits until it times out.
- `scripts/seed-catalog.ts` imports from `scripts/self-check.ts`.
