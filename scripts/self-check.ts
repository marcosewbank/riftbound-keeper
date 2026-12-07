import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DHASH_BITS, dHashFromRgba, hammingHex } from "../src/lib/dhash";
import { clampCrop, mapContainCrop, mapCoverCrop } from "../src/lib/frame";
import { resizeCardGuide } from "../src/lib/guide";
import { isClearMatch, rankByHash } from "../src/lib/match";
import { parseBackup } from "../src/lib/backup";
import { accessFor } from "../src/lib/access";
import { cardMatchesFilters } from "../src/lib/collection-filters";
import { compareDeck, comparisonSummary, neededCards, neededText, parseDeckList, type DeckCardRef } from "../src/lib/deck";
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
  const spell: Card = {
    ...base,
    id: "spell",
    name: "Quiet",
    hash: null,
    subtitle: "Smite",
    domains: ["Mind"],
    might: null,
    rarity: "Uncommon",
    rulesText: "Assault. Hidden.",
  };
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
  if (!cardMatchesFilters(spell, { ...open, rules: "hidden" }) || !cardMatchesFilters(spell, { ...open, rules: "assault" })) {
    throw new Error("Rules search should match effect text");
  }
  if (cardMatchesFilters(fury, { ...open, rules: "hidden" }) || cardMatchesFilters(spell, { ...open, name: "hidden" })) {
    throw new Error("Rules search should stay off the card name");
  }
  if (!cardMatchesFilters(spell, { ...open, query: "hidden" }) || !cardMatchesFilters(fury, { ...open, query: "smi" })) {
    throw new Error("Catalog search should match rules text and the card name");
  }
  if (cardMatchesFilters(fury, { ...open, query: "hidden" }) || cardMatchesFilters(spell, { ...open, query: "smit" })) {
    throw new Error("Catalog search should ignore a subtitle and unrelated cards");
  }
  const champion: Card = { ...base, id: "champ", name: "Hero", hash: null, type: "Champion Unit" };
  const legend: Card = { ...base, id: "legend", name: "Story", hash: null, type: "Legend" };
  const plainSpell: Card = { ...spell, type: "Spell" };
  if (!cardMatchesFilters(plainSpell, { ...open, type: "spell" }) || cardMatchesFilters(fury, { ...open, type: "spell" })) {
    throw new Error("Spell filter should keep spells");
  }
  if (!cardMatchesFilters(fury, { ...open, type: "unit" }) || !cardMatchesFilters(champion, { ...open, type: "unit" })) {
    throw new Error("Unit filter should keep units, including champion units");
  }
  if (!cardMatchesFilters(champion, { ...open, type: "champion" }) || cardMatchesFilters(fury, { ...open, type: "champion" })) {
    throw new Error("Champion filter should keep champion cards");
  }
  if (!cardMatchesFilters(legend, { ...open, type: "legend" }) || cardMatchesFilters(champion, { ...open, type: "legend" })) {
    throw new Error("Legend filter should keep legends");
  }
}

function assertDecks(): void {
  if (accessFor("/decks", false) !== "login") throw new Error("Decks stay behind sign-in");
  if (accessFor("/decks/share/abc", false) !== "allow") throw new Error("A shared deck link should open without an account");
  if (accessFor("/catalog", false) !== "allow") throw new Error("The catalog stays public");

  const catalog: DeckCardRef[] = [
    { id: "legend-1", name: "Unforgiven", subtitle: null, cardCode: "OGN-259/298", type: "Legend", collectorNumber: 259, setId: "OGN" },
    { id: "legend-2", name: "Unforgiven", subtitle: null, cardCode: "OGN-305/298", type: "Legend", collectorNumber: 305, setId: "OGN" },
    { id: "champ", name: "Yasuo", subtitle: "Windrider", cardCode: "OGN-205/298", type: "Champion Unit", collectorNumber: 205, setId: "OGN" },
    { id: "champ-alt", name: "Yasuo", subtitle: "Windrider", cardCode: "OGN-205a/298", type: "Champion Unit", collectorNumber: 205, setId: "OGN" },
    { id: "rune-a", name: "Fury Rune", subtitle: null, cardCode: "OGN-007/298", type: "Basic Rune", collectorNumber: 7, setId: "OGN" },
    { id: "rune-b", name: "Fury Rune", subtitle: null, cardCode: "OGN-007a/298", type: "Basic Rune", collectorNumber: 7, setId: "OGN" },
    { id: "spell", name: "Charm", subtitle: null, cardCode: "OGN-010/298", type: "Spell", collectorNumber: 10, setId: "OGN" },
    { id: "field", name: "The Grand Plaza", subtitle: null, cardCode: "OGN-280/298", type: "Battlefield", collectorNumber: 280, setId: "OGN" },
    { id: "token", name: "Recruit", subtitle: null, cardCode: "OGN-271/298", type: "Token Unit", collectorNumber: 271, setId: "OGN" },
  ];
  const draft = parseDeckList(
    [
      "Legend:",
      "1 Yasuo, Unforgiven",
      "Champion:",
      "1 Yasuo, Windrider",
      "MainDeck:",
      "3 Charm",
      "Sideboard:",
      "1 Charm",
      "Runes:",
      "6 Fury Rune",
      "Battlefields:",
      "1 The Grand Plaza",
      "Tokens:",
      "1 Recruit",
    ].join("\n"),
    catalog,
  );
  if (draft.sections.legend[0]?.cardId !== "legend-1") throw new Error("A legend line should keep the legend card");
  if (draft.sections.champion[0]?.cardId !== "champ") throw new Error("Champion import should skip the alternate art");
  if (draft.sections.deck[0]?.count !== 3 || draft.sections.runes[0]?.cardId !== "rune-a") {
    throw new Error("Deck import should fill the main deck and the base rune");
  }
  if (draft.sections.sideboard[0]?.cardId !== "spell" || draft.sections.battlefields[0]?.cardId !== "field" || draft.sections.tokens[0]?.cardId !== "token") {
    throw new Error("Sideboard, battlefields, and tokens should each keep their cards");
  }
  const compared = compareDeck(
    draft.sections,
    [
      { id: "rune-b", count: 6 },
      { id: "spell", count: 3 },
    ],
    catalog,
  );
  if (compared.runes[0]?.status !== "have" || compared.runes[0]?.short !== 0) {
    throw new Error("Runes are treated as owned and are never needed");
  }
  const bareRunes = compareDeck(draft.sections, [], catalog);
  if (bareRunes.runes[0]?.status !== "have" || bareRunes.runes[0]?.short !== 0) {
    throw new Error("A player with no runes in the collection still has every rune");
  }
  const rift = parseDeckList(
    ["Legend:", "1 Reksai, Void Burrower", "Rune Pool:", "6 Fury Rune"].join("\n"),
    [
      ...catalog,
      { id: "void", name: "Void Burrower", subtitle: null, cardCode: "SFD-187/221", type: "Legend", collectorNumber: 187, setId: "SFD" },
      { id: "reksai", name: "Rek'Sai", subtitle: "Breacher", cardCode: "SFD-029/221", type: "Champion Unit", collectorNumber: 29, setId: "SFD" },
    ],
  );
  if (rift.sections.legend[0]?.cardId !== "void" || rift.sections.runes[0]?.cardId !== "rune-a" || rift.sections.runes[0]?.count !== 6) {
    throw new Error("Rune Pool and a name without an apostrophe should import");
  }
  if (compared.deck[0]?.status !== "have" || compared.sideboard[0]?.status !== "need" || compared.sideboard[0]?.short !== 1) {
    throw new Error("Owned copies should cover the main deck before the sideboard");
  }
  if (compared.champion[0]?.status !== "need") throw new Error("A missing champion should be marked as needed");
  const summary = comparisonSummary(compared);
  if (summary.owned !== 9 || summary.needed !== 5) {
    throw new Error(`Comparison totals were ${summary.owned} owned and ${summary.needed} needed`);
  }
  const needed = neededCards(compared);
  if (needed.reduce((sum, row) => sum + row.count, 0) !== summary.needed) {
    throw new Error("The export list should hold every missing copy");
  }
  if (!neededText(needed, catalog).includes("1 Yasuo, Windrider (OGN-205/298)")) {
    throw new Error("The text export should name each missing card with its code");
  }
  let rejected = false;
  try {
    parseDeckList("MainDeck:\n1 Not A Card", catalog);
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("An unknown card should not import");
  const bulk = parseDeckList("3 Charm\nRunes:\n6 Fury Rune", catalog, "sideboard");
  if (bulk.sections.sideboard[0]?.count !== 3 || bulk.sections.runes[0]?.count !== 6) {
    throw new Error("Lines before a header should go to the chosen section");
  }
}

export function assertDocs(): void {
  const doc = readFileSync("docs/features.md", "utf8");
  const files = (readdirSync("src", { recursive: true }) as string[])
    .map((file) => `src/${file}`)
    .filter((file) => /^src\/(app\/.*page\.tsx|app\/actions\/.*\.ts|components\/.*\.tsx|lib\/.*\.ts)$/.test(file));
  const unlisted = files.filter((file) => !doc.includes(`\`${file}\``));
  if (unlisted.length) throw new Error(`Add to docs/features.md: ${unlisted.join(", ")}`);
  const stale = [...doc.matchAll(/`(src\/[^`]+)`/g)].map((match) => match[1]).filter((file) => !existsSync(file));
  if (stale.length) throw new Error(`docs/features.md names missing files: ${stale.join(", ")}`);
}

if (process.argv[1]?.includes("self-check")) {
  assertDHashSamples();
  assertDecks();
  assertDocs();
  console.log("self-check ok");
}
