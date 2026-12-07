# Feature map

Find the feature, open only those files. `npm run check` fails if a page, action, component or lib file is missing here, or if a `src/` path here no longer exists. Keep paths in backticks.

## Collection (`/`)
- Page `src/app/page.tsx` → `src/components/CollectionHome.tsx`
- Actions `src/app/actions/collection.ts` → `src/lib/collection-store.ts` → table `collections`
- Filters `src/lib/collection-filters.ts` (shared with Catalog), domain colors `src/lib/domains.ts`

## Catalog (`/catalog`, public)
- `src/app/catalog/page.tsx` → `src/components/CatalogBrowser.tsx`
- `FilterRow` and `FilterChip` are duplicated in `CollectionHome` and `CatalogBrowser`. Change both.

## Card detail (`/card/[id]`, public)
- `src/app/card/[id]/page.tsx` → `src/components/CardDetail.tsx` (reads the id on the client)

## Add a card (`/add`)
- `src/app/add/page.tsx` → `src/components/AddCardScreen.tsx`

## Scan (`/scan`)
- `src/app/scan/page.tsx` → `src/components/ScanScreen.tsx`
- Hash `src/lib/dhash.ts`, ranking and accept thresholds `src/lib/match.ts`
- Camera crop `src/lib/frame.ts`, draggable frame `src/lib/guide.ts` (saved in `localStorage`)
- The Scan tab in `Nav` fires the `riftbound-capture` window event to take the picture.

## Decks (`/decks`, `/decks/[id]`)
- `src/app/decks/page.tsx` → `src/components/DecksHome.tsx`
- `src/app/decks/[id]/page.tsx` → `src/components/DeckBoard.tsx`
- Actions `src/app/actions/decks.ts` → `src/lib/deck-store.ts` → table `decks`
- Sections, import parsing, owned vs needed: `src/lib/deck.ts` (pure, 370 lines)

## Cards needed (`/decks/[id]/needed`)
- `src/app/decks/[id]/needed/page.tsx` → `src/components/NeededScreen.tsx` (draws the image export on a canvas)

## Shared deck (`/decks/share/[shareId]`, public)
- `src/app/decks/share/[shareId]/page.tsx` → `DeckBoard`, editable only by the owner

## Backup (`/backup`)
- `src/app/backup/page.tsx` → `src/components/BackupScreen.tsx`
- File format and limits (`MAX_COUNT`, `MAX_ADD`, `MAX_NOTE_LENGTH`, card id pattern): `src/lib/backup.ts`

## Accounts (`/login`, `/register`, `/account`)
- `src/app/login/page.tsx` → `src/components/LoginScreen.tsx`
- `src/app/register/page.tsx` → `src/components/RegisterScreen.tsx`
- `src/app/account/page.tsx` (markup lives in the page)
- Actions `src/app/actions/auth.ts` → `src/lib/users.ts` → table `users`
- Auth.js: `src/auth.ts`, `src/auth.config.ts`; redirect safety `src/lib/paths.ts`
- Gate: `src/proxy.ts` → `src/lib/access.ts`
- `src/components/SessionRefresh.tsx` re-reads the session after a server-action sign in.

## Shared
- UI: `src/components/PageHeader.tsx` (title and account menu), `src/components/Nav.tsx` (tab bar),
  `src/components/CardImage.tsx`, `src/components/CountStepper.tsx`, `src/components/SelectedCardHeading.tsx`
- Catalog access `src/lib/catalog.ts`, types `src/lib/types.ts`, database `src/lib/db.ts`
- `src/lib/use-mounted.ts` (guard for portals), `src/lib/rules-text.ts` (used by the seed script only)

## Styles (`src/app/globals.css`, about 1000 lines)
Do not read it whole. Grep for the class prefix, then read that range. Roughly in file order:

| Area | Prefixes |
| --- | --- |
| Colors and tokens | `:root` |
| Shell and header | `.app-shell`, `.page-head`, `.account-` |
| Controls | `.search`, `.text-input`, `.chip`, `.button`, `.stack`, `.row`, `.stepper` |
| Cards and galleries | `.tile`, `.art`, `.selected-card`, `.filter-menu`, `.gallery`, `.qty-pop`, `.hero` |
| Tab bar | `.tabbar`, `.tab` |
| Scan | `.frame`, `.scan-`, `.catalog-dock`, `.pick-row`, `.candidate` |
| Decks | `.deck-`, `.needed-` |
