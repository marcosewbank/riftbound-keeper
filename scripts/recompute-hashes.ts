import { hammingHex } from "../src/lib/dhash";
import { dHashImageBytes, fetchImage, hashRequestUrl, mapPool, queueCatalogWrite, readCatalog, writeCatalog } from "./hash-image";

const missingOnly = process.argv.includes("--missing");

async function main(): Promise<void> {
  const catalog = await readCatalog();
  const targets = catalog.cards.filter((card) => card.image && (!missingOnly || !card.hash));
  console.log(`Hashing ${targets.length} images${missingOnly ? " (missing only)" : ""}…`);
  let done = 0;
  let failed = 0;
  await mapPool(targets, 8, async (card) => {
    try {
      const bytes = await fetchImage(hashRequestUrl(card.image));
      const hash = await dHashImageBytes(bytes);
      const again = await dHashImageBytes(bytes);
      if (hammingHex(hash, again) !== 0) throw new Error("unstable hash");
      card.hash = hash;
    } catch (error) {
      card.hash = null;
      failed += 1;
      const message = error instanceof Error ? error.message : "unknown error";
      console.warn(`hash failed ${card.id}: ${message}`);
    }
    done += 1;
    if (done % 100 === 0 || done === targets.length) {
      await queueCatalogWrite(catalog);
      console.log(`${done}/${targets.length}`);
    }
  });
  await writeCatalog(catalog);
  const unhashed = catalog.cards.filter((card) => !card.hash).length;
  console.log(`Done. ${unhashed} cards have no hash. Failures this run: ${failed}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
