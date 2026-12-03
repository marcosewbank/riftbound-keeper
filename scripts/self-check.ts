import { DHASH_BITS, dHashFromRgba, hammingHex } from "../src/lib/dhash";
import { clampCrop, mapCoverCrop } from "../src/lib/frame";
import { isClearMatch, rankByHash } from "../src/lib/match";
import { parseBackup } from "../src/lib/backup";
import type { Card } from "../src/lib/types";

export function assertDHashSamples(): void {
  const width = 17;
  const height = 16;
  const rising = new Uint8Array(width * height * 4);
  const falling = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      rising[index] = rising[index + 1] = rising[index + 2] = x * 10;
      falling[index] = falling[index + 1] = falling[index + 2] = (width - 1 - x) * 10;
      rising[index + 3] = falling[index + 3] = 255;
    }
  }
  const brightens = dHashFromRgba(rising, width, height);
  const darkens = dHashFromRgba(falling, width, height);
  if (brightens !== "f".repeat(64)) throw new Error(`Expected all-ones hash, got ${brightens}`);
  if (darkens !== "0".repeat(64)) throw new Error(`Expected all-zero hash, got ${darkens}`);
  if (hammingHex(brightens, brightens) !== 0) throw new Error("Identical hashes should have distance 0");
  if (hammingHex(brightens, darkens) !== DHASH_BITS) throw new Error("Opposite hashes should differ in every bit");

  const crop = mapCoverCrop(
    { width: 1000, height: 1000 },
    { left: 0, top: 0, width: 200, height: 200 },
    { left: 50, top: 40, width: 100, height: 120 },
  );
  if (!crop || crop.x !== 250 || crop.y !== 200 || crop.width !== 500 || crop.height !== 600) {
    throw new Error(`Unexpected crop ${JSON.stringify(crop)}`);
  }
  if (clampCrop({ x: -10, y: 0, width: 30, height: 20 }, 100, 100)?.width !== 20) {
    throw new Error("Crop clamp failed");
  }

  const base = {
    subtitle: null,
    set: { id: "OGN", name: "Origins" },
    collectorNumber: 1,
    cardCode: "OGN-001/298",
    type: "Unit",
    domains: [],
    energy: null,
    might: null,
    power: null,
    rarity: "Common",
    rulesText: "",
    artist: "",
    image: "",
    orientation: "portrait" as const,
  };
  const cards: Card[] = [
    { ...base, id: "a", name: "Alpha", hash: "f".repeat(64) },
    { ...base, id: "b", name: "Beta", hash: `${"0".repeat(8)}${"f".repeat(56)}` },
    { ...base, id: "c", name: "Gamma", hash: "0".repeat(64) },
  ];
  const ranked = rankByHash("f".repeat(64), cards);
  if (ranked[0]?.card.id !== "a" || ranked[0].distance !== 0) throw new Error("Ranking failed");
  if (!isClearMatch(ranked)) throw new Error("A perfect match should auto-accept");
  const ambiguous: Card[] = [
    { ...cards[0], hash: "f".repeat(63) + "e" },
    { ...cards[1], hash: "f".repeat(63) + "c" },
  ];
  if (isClearMatch(rankByHash("f".repeat(64), ambiguous))) {
    throw new Error("A close second guess should not auto-accept");
  }
  const far = rankByHash("0".repeat(64), [cards[0]]);
  if (isClearMatch(far)) throw new Error("A distant match should not auto-accept");

  const backup = parseBackup({
    format: "riftbound-keeper-collection",
    version: 1,
    exportedAt: "2026-12-03T00:00:00.000Z",
    cards: [
      { id: "ogn-001-298", count: 2, storageNote: "Binder" },
      { id: "ogn-001-298", count: 1, storageNote: "Box" },
    ],
  });
  if (backup.length !== 1 || backup[0]?.count !== 1 || backup[0].storageNote !== "Box") {
    throw new Error("Backup parser should keep the last row for a card");
  }
  let rejected = false;
  try {
    parseBackup({ format: "other", version: 1, cards: [] });
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("Foreign backup files should be rejected");
}

if (process.argv[1]?.includes("self-check")) {
  assertDHashSamples();
  console.log("self-check ok");
}
