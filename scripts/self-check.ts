import { DHASH_BITS, dHashFromRgba, hammingHex } from "../src/lib/dhash";
import { clampCrop, mapContainCrop, mapCoverCrop } from "../src/lib/frame";
import { resizeCardGuide } from "../src/lib/guide";
import { isClearMatch, rankByHash } from "../src/lib/match";
import { parseBackup } from "../src/lib/backup";
import { cardMatchesFilters } from "../src/lib/collection-filters";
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

  const letterboxed = mapContainCrop(
    { width: 1600, height: 900 },
    { left: 0, top: 0, width: 400, height: 180 },
    { left: 90, top: 20, width: 80, height: 112 },
  );
  if (!letterboxed || letterboxed.x !== 250 || letterboxed.y !== 100 || letterboxed.width !== 400 || letterboxed.height !== 560) {
    throw new Error(`Contain crop missed the card inside the guide: ${JSON.stringify(letterboxed)}`);
  }
  const covered = mapCoverCrop(
    { width: 1600, height: 900 },
    { left: 0, top: 0, width: 400, height: 180 },
    { left: 90, top: 20, width: 80, height: 112 },
  );
  if (covered && letterboxed.x === covered.x && letterboxed.y === covered.y) {
    throw new Error("Contain and cover must disagree when the stage is wider than the camera");
  }
  const fitted = mapContainCrop(
    { width: 1600, height: 900 },
    { left: 10, top: 30, width: 320, height: 180 },
    { left: 50, top: 48, width: 80, height: 112 },
  );
  if (!fitted || fitted.x !== 200 || fitted.y !== 90 || fitted.width !== 400 || fitted.height !== 560) {
    throw new Error(`Matched-aspect crop was not a uniform slice: ${JSON.stringify(fitted)}`);
  }
  if (Math.abs(fitted.width / fitted.height - 80 / 112) > 0.001) {
    throw new Error("Crop aspect drifted from the guide");
  }

  const aspect = 744 / 1039;
  const bounds = { width: 400, height: 700 };
  const start = { left: 80, top: 120, width: 200, height: 200 / aspect };
  const moved = resizeCardGuide(start, 30, 40, "move", aspect, bounds);
  if (moved.left !== 110 || moved.top !== 160 || moved.width !== start.width) {
    throw new Error(`Guide move failed ${JSON.stringify(moved)}`);
  }
  const grown = resizeCardGuide(start, 40, 0, "se", aspect, bounds);
  if (Math.abs(grown.width / grown.height - aspect) > 0.001 || grown.left !== start.left || grown.top !== start.top) {
    throw new Error(`Guide corner resize lost the card shape ${JSON.stringify(grown)}`);
  }
  const edge = resizeCardGuide(start, 24, 0, "e", aspect, bounds);
  if (Math.abs(edge.width / edge.height - aspect) > 0.001 || edge.left !== start.left) {
    throw new Error(`Guide edge resize lost the card shape ${JSON.stringify(edge)}`);
  }
  const blocked = resizeCardGuide(start, -500, -500, "move", aspect, bounds);
  if (blocked.left !== 0 || blocked.top !== 0) {
    throw new Error(`Guide should stay on the camera ${JSON.stringify(blocked)}`);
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

  const fury: Card = { ...base, id: "fury", name: "Smite", hash: null, domains: ["Fury"], might: "2", rarity: "Common", set: { id: "UNL", name: "Unleashed" } };
  const both: Card = { ...base, id: "both", name: "Twin", hash: null, domains: ["Fury", "Calm"], might: "5", rarity: "Rare", set: { id: "OGN", name: "Origins" } };
  const spell: Card = { ...base, id: "spell", name: "Quiet", hash: null, subtitle: "Smite", domains: ["Mind"], might: null, rarity: "Uncommon" };
  const open = { name: "", setId: "all", rarity: "all", colors: [] as string[], might: "all" };
  if (!cardMatchesFilters(fury, open) || !cardMatchesFilters(spell, open)) throw new Error("An open gallery should keep every owned card");
  if (cardMatchesFilters(spell, { ...open, name: "smit" })) throw new Error("Name search should ignore the subtitle");
  if (!cardMatchesFilters(fury, { ...open, name: "smi" })) throw new Error("Name search should match the card name");
  if (!cardMatchesFilters(fury, { ...open, colors: ["Fury", "Calm"] }) || !cardMatchesFilters(both, { ...open, colors: ["Fury", "Calm"] })) {
    throw new Error("Several colors should match a card that has any of them");
  }
  if (cardMatchesFilters(spell, { ...open, colors: ["Fury", "Calm"] })) throw new Error("A Mind card should stay out of a Fury and Calm filter");
  if (cardMatchesFilters(spell, { ...open, might: "2" }) || !cardMatchesFilters(fury, { ...open, might: "2" })) {
    throw new Error("Might filter should match that number only");
  }
  if (cardMatchesFilters(fury, { ...open, setId: "OGN", rarity: "Rare" })) throw new Error("Set and rarity should both have to match");
}

if (process.argv[1]?.includes("self-check")) {
  assertDHashSamples();
  console.log("self-check ok");
}
