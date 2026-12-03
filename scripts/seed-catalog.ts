import { hammingHex } from "../src/lib/dhash";
import { assertDHashSamples } from "./self-check";
import { dHashImageBytes, fetchImage, hashRequestUrl, mapPool, queueCatalogWrite, writeCatalog, HASH_IMAGE_WIDTH } from "./hash-image";
import { normalizeCard, normalizeSets } from "./normalize";
import type { Card, CatalogFile } from "../src/lib/types";

const GALLERY_PAGE = "https://playriftbound.com/en-us/card-gallery/";
const USER_AGENT = "riftbound-keeper-seed/1.0";

async function detectBuildId(): Promise<string> {
  const response = await fetch(GALLERY_PAGE, {
    headers: { "user-agent": USER_AGENT, accept: "text/html" },
  });
  if (!response.ok) throw new Error(`Gallery page returned ${response.status}`);
  const html = await response.text();
  const match = html.match(/\/_next\/static\/([^/]+)\/_buildManifest\.js/);
  if (!match) throw new Error("Could not find BUILD_ID on the gallery page");
  return match[1];
}

function galleryCards(payload: unknown): { cards: unknown[]; sets: unknown[] } {
  const page = (payload as { pageProps?: { page?: { blades?: unknown[] } } }).pageProps?.page;
  const blades = page?.blades;
  if (!Array.isArray(blades)) throw new Error("Gallery JSON has no blades");
  const gallery = blades.find((blade) => (blade as { type?: string }).type === "riftboundCardGallery") as
    | { cards?: { items?: unknown[] }; sets?: { items?: unknown[] } }
    | undefined;
  if (!gallery?.cards?.items) throw new Error("Gallery JSON has no card list");
  return { cards: gallery.cards.items, sets: gallery.sets?.items ?? [] };
}

async function hashCard(card: Card): Promise<string | null> {
  if (!card.image) return null;
  const bytes = await fetchImage(hashRequestUrl(card.image));
  const first = await dHashImageBytes(bytes);
  const second = await dHashImageBytes(bytes);
  if (first !== second) throw new Error(`Hash was not stable for ${card.id}`);
  return first;
}

async function main(): Promise<void> {
  assertDHashSamples();
  const buildId = await detectBuildId();
  const dataUrl = `https://riftbound.leagueoflegends.com/_next/data/${buildId}/en-us/card-gallery.json`;
  console.log(`Fetching ${dataUrl}`);
  const response = await fetch(dataUrl, { headers: { "user-agent": USER_AGENT, accept: "application/json" } });
  if (!response.ok) throw new Error(`Gallery data returned ${response.status}`);
  const payload: unknown = await response.json();
  const raw = galleryCards(payload);
  const sets = normalizeSets(raw.sets);
  const setOrder = new Map(sets.map((set, index) => [set.id, index]));
  const cards = raw.cards
    .map((item) => normalizeCard(item))
    .filter((card): card is Card => card !== null)
    .sort(
      (left, right) =>
        (setOrder.get(left.set.id) ?? 999) - (setOrder.get(right.set.id) ?? 999) ||
        left.collectorNumber - right.collectorNumber ||
        left.id.localeCompare(right.id),
    );
  if (cards.length === 0) throw new Error("No cards were normalized");
  const catalog: CatalogFile = {
    source: {
      galleryPage: GALLERY_PAGE,
      dataUrl,
      buildId,
      fetchedAt: new Date().toISOString(),
    },
    hash: {
      algorithm: "dhash-16-box-v1",
      bits: 256,
      imageWidth: HASH_IMAGE_WIDTH,
    },
    sets,
    cards,
  };
  await writeCatalog(catalog);
  console.log(`Wrote ${cards.length} cards. Hashing images…`);

  let done = 0;
  let failed = 0;
  await mapPool(cards, 8, async (card) => {
    try {
      card.hash = await hashCard(card);
      if (!card.hash) failed += 1;
    } catch (error) {
      card.hash = null;
      failed += 1;
      const message = error instanceof Error ? error.message : "unknown error";
      console.warn(`hash failed ${card.id}: ${message}`);
    }
    done += 1;
    if (done % 100 === 0 || done === cards.length) {
      await queueCatalogWrite(catalog);
      console.log(`${done}/${cards.length} hashed, ${failed} missing`);
    }
  });
  await writeCatalog(catalog);

  const sample = cards.find((card) => card.hash && card.image);
  if (sample?.hash) {
    const again = await dHashImageBytes(await fetchImage(hashRequestUrl(sample.image)));
    const distance = hammingHex(sample.hash, again);
    if (distance !== 0) {
      throw new Error(`Recheck hash for ${sample.id} differed by ${distance}`);
    }
    console.log(`Rechecked ${sample.id}: distance 0`);
  }
  console.log(`Snapshot ready. ${cards.length - failed} hashes, ${failed} without a hash.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
