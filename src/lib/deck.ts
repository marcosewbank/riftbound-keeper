export const DECK_SECTIONS = [
  { id: "legend", label: "Legend" },
  { id: "champion", label: "Champion" },
  { id: "deck", label: "Deck" },
  { id: "sideboard", label: "Sideboard" },
  { id: "runes", label: "Runes" },
  { id: "battlefields", label: "Battlefields" },
  { id: "tokens", label: "Tokens" },
] as const;

export type DeckSectionId = (typeof DECK_SECTIONS)[number]["id"];

export type DeckCard = {
  cardId: string;
  count: number;
};

export type DeckSections = Record<DeckSectionId, DeckCard[]>;

export type DeckCardRef = {
  id: string;
  name: string;
  subtitle: string | null;
  cardCode: string;
  type: string;
  collectorNumber: number;
  setId: string;
};

export type DeckDraft = {
  name: string;
  sections: DeckSections;
};

export type StoredDeck = {
  id: string;
  ownerId: string;
  name: string;
  shareId: string;
  sections: DeckSections;
  updatedAt: string;
};

export type ComparedLine = DeckCard & {
  owned: number;
  short: number;
  status: "have" | "need";
};

const MAX_COPIES = 99;
const MAX_LINES = 80;
const NAME_LIMIT = 80;

const HEADER_TO_SECTION: Record<string, DeckSectionId | "name"> = {
  legend: "legend",
  legends: "legend",
  champion: "champion",
  champions: "champion",
  "chosen champion": "champion",
  deck: "deck",
  maindeck: "deck",
  "main deck": "deck",
  sideboard: "sideboard",
  runes: "runes",
  rune: "runes",
  "rune deck": "runes",
  "rune pool": "runes",
  "runes pool": "runes",
  battlefields: "battlefields",
  battlefield: "battlefields",
  tokens: "tokens",
  token: "tokens",
  bench: "tokens",
  "the bench": "tokens",
  name: "name",
  "deck name": "name",
};

const SECTION_TYPE: Record<DeckSectionId, string | null> = {
  legend: "legend",
  champion: "champion",
  deck: null,
  sideboard: null,
  runes: "rune",
  battlefields: "battlefield",
  tokens: "token",
};

export function emptySections(): DeckSections {
  return {
    legend: [],
    champion: [],
    deck: [],
    sideboard: [],
    runes: [],
    battlefields: [],
    tokens: [],
  };
}

export function identityKey(card: { name: string; subtitle: string | null }): string {
  return `${card.name.trim().toLowerCase()}\n${(card.subtitle ?? "").trim().toLowerCase()}`;
}

export function cleanDeckName(value: string): string {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return "Untitled deck";
  if (name.length > NAME_LIMIT) return name.slice(0, NAME_LIMIT);
  return name;
}

export function normalizeSections(value: unknown): DeckSections {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const sections = emptySections();
  for (const section of DECK_SECTIONS) {
    const rows = source[section.id];
    if (!Array.isArray(rows)) continue;
    const merged = new Map<string, number>();
    for (const row of rows) {
      const parsed = readRow(row);
      if (!parsed) continue;
      merged.set(parsed.cardId, Math.min(MAX_COPIES, (merged.get(parsed.cardId) ?? 0) + parsed.count));
    }
    sections[section.id] = [...merged.entries()].slice(0, MAX_LINES).map(([cardId, count]) => ({ cardId, count }));
  }
  return sections;
}

function readRow(value: unknown): DeckCard | null {
  if (typeof value === "string") return { cardId: value, count: 1 };
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const cardId = typeof record.cardId === "string" ? record.cardId : typeof record.id === "string" ? record.id : "";
  const count = typeof record.count === "number" ? record.count : 1;
  if (!cardId || !Number.isInteger(count) || count < 1 || count > MAX_COPIES) return null;
  return { cardId, count };
}

// Lines before any section header go to defaultSection, or are skipped without one.
export function parseDeckList(
  text: string,
  catalogCards: readonly DeckCardRef[],
  defaultSection?: DeckSectionId,
): DeckDraft {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Paste a deck list first.");
  if (trimmed.startsWith("{")) return parseDeckJson(trimmed, catalogCards);
  return parseDeckText(trimmed, catalogCards, defaultSection);
}

function parseDeckJson(text: string, catalogCards: readonly DeckCardRef[]): DeckDraft {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("That deck file is not valid JSON.");
  }
  if (!value || typeof value !== "object") throw new Error("That deck file is not a deck.");
  const record = value as Record<string, unknown>;
  const sections = normalizeSections(record.sections && typeof record.sections === "object" ? record.sections : record);
  assertKnownCards(sections, catalogCards);
  const name = typeof record.name === "string" ? cleanDeckName(record.name) : "Imported deck";
  if (totalCards(sections) === 0) throw new Error("That deck has no cards.");
  return { name, sections };
}

function parseDeckText(text: string, catalogCards: readonly DeckCardRef[], defaultSection?: DeckSectionId): DeckDraft {
  const sections = emptySections();
  let name = "Imported deck";
  let current: DeckSectionId | "name" | null = defaultSection ?? null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    const header = HEADER_TO_SECTION[line.replace(/:$/, "").trim().toLowerCase()];
    if (line.endsWith(":") && header) {
      current = header;
      continue;
    }
    if (!current) continue;
    if (current === "name") {
      name = cleanDeckName(line);
      continue;
    }
    const { count, label } = splitCount(line);
    const card = resolveCard(label, current, catalogCards);
    const existing = sections[current].find((row) => row.cardId === card.id);
    if (existing) existing.count = Math.min(MAX_COPIES, existing.count + count);
    else sections[current].push({ cardId: card.id, count });
  }
  if (totalCards(sections) === 0) {
    throw new Error("Paste a Piltover Archive deck list with sections such as Legend: and MainDeck:.");
  }
  return { name, sections };
}

function splitCount(line: string): { count: number; label: string } {
  const match = line.match(/^(\d+)\s*[xX]?\s+(.+)$/);
  if (!match) return { count: 1, label: line };
  const count = Number(match[1]);
  if (!Number.isInteger(count) || count < 1 || count > MAX_COPIES) {
    throw new Error(`The count on "${line}" must be a whole number from 1 to ${MAX_COPIES}.`);
  }
  return { count, label: match[2].trim() };
}

function resolveCard(label: string, section: DeckSectionId, catalogCards: readonly DeckCardRef[]): DeckCardRef {
  const code = label.match(/^[A-Za-z0-9]{2,6}-[A-Za-z0-9*]+(?:\/\d+)?$/);
  if (code) {
    const wanted = label.toUpperCase();
    const head = wanted.split("/")[0];
    const matches = catalogCards.filter((card) => {
      const cardCode = card.cardCode.toUpperCase();
      return cardCode === wanted || cardCode.split("/")[0] === head || card.id.toLowerCase() === label.toLowerCase();
    });
    if (matches.length === 0) throw new Error(`No card matches ${label}.`);
    return pickPrinting(matches);
  }

  const titled = splitTitle(label);
  let matches = catalogCards.filter((card) => sameName(card, titled.name, titled.subtitle));
  if (matches.length === 0 && titled.subtitle) {
    const byLegendName = catalogCards.filter(
      (card) => sameName(card, titled.subtitle ?? "", null) && card.type.toLowerCase().includes("legend"),
    );
    if (section === "legend" && byLegendName.length > 0) matches = byLegendName;
  }
  if (matches.length === 0) {
    matches = catalogCards.filter((card) => sameName(card, titled.full, null));
  }
  if (matches.length === 0) throw new Error(`No card matches ${label}.`);

  const identities = new Map<string, DeckCardRef[]>();
  for (const card of matches) {
    const key = identityKey(card);
    identities.set(key, [...(identities.get(key) ?? []), card]);
  }
  let groups = [...identities.values()];
  const typeWord = SECTION_TYPE[section];
  if (groups.length > 1 && typeWord) {
    const typed = groups.filter((group) => group.some((card) => card.type.toLowerCase().includes(typeWord)));
    if (typed.length > 0) groups = typed;
  }
  if (groups.length !== 1) throw new Error(`${label} matches more than one card. Use its card code.`);
  return pickPrinting(groups[0]);
}

function sameName(card: DeckCardRef, name: string, subtitle: string | null): boolean {
  if (norm(card.name) !== name) return false;
  if (subtitle === null) return true;
  return norm(card.subtitle ?? "") === subtitle;
}

function splitTitle(label: string): { name: string; subtitle: string | null; full: string } {
  const full = norm(label);
  const parts = label.split(/\s+[-–—]\s+|,\s+/);
  if (parts.length >= 2) {
    const subtitle = norm(parts.pop() ?? "");
    const name = norm(parts.join(", "));
    if (name && subtitle) return { name, subtitle, full };
  }
  return { name: full, subtitle: null, full };
}

function pickPrinting(cards: DeckCardRef[]): DeckCardRef {
  return [...cards].sort((left, right) => {
    const rank = Number(isAlternate(left)) - Number(isAlternate(right));
    if (rank !== 0) return rank;
    const setOrder = left.setId.localeCompare(right.setId);
    if (setOrder !== 0) return setOrder;
    return left.collectorNumber - right.collectorNumber || left.id.localeCompare(right.id);
  })[0];
}

function isAlternate(card: DeckCardRef): boolean {
  const suffix = card.cardCode.split("/")[0].split("-").slice(1).join("-");
  return !(/^\d+$/.test(suffix) || /^[A-Za-z]+\d+$/.test(suffix));
}

function assertKnownCards(sections: DeckSections, catalogCards: readonly DeckCardRef[]): void {
  const known = new Set(catalogCards.map((card) => card.id));
  for (const section of DECK_SECTIONS) {
    for (const row of sections[section.id]) {
      if (!known.has(row.cardId)) throw new Error(`No card matches ${row.cardId}.`);
    }
  }
}

function norm(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/['’ʻʼ]/g, "")
    .replace(/\s+/g, " ");
}

export function totalCards(sections: DeckSections): number {
  return DECK_SECTIONS.reduce((sum, section) => sum + sections[section.id].reduce((inner, row) => inner + row.count, 0), 0);
}

export function compareDeck(
  sections: DeckSections,
  collection: readonly { id: string; count: number }[],
  catalogCards: readonly DeckCardRef[],
): Record<DeckSectionId, ComparedLine[]> {
  const byId = new Map(catalogCards.map((card) => [card.id, card]));
  const ownedByIdentity = new Map<string, number>();
  for (const entry of collection) {
    if (entry.count < 1) continue;
    const card = byId.get(entry.id);
    if (!card) continue;
    const key = identityKey(card);
    ownedByIdentity.set(key, (ownedByIdentity.get(key) ?? 0) + entry.count);
  }

  const compared = emptySections() as unknown as Record<DeckSectionId, ComparedLine[]>;
  for (const section of DECK_SECTIONS) {
    compared[section.id] = sections[section.id].map((row) => {
      // Runes are basic resources. Every player is treated as owning them,
      // so they are never missing and they do not spend collection copies.
      if (section.id === "runes") {
        return { ...row, owned: row.count, short: 0, status: "have" as const };
      }
      const card = byId.get(row.cardId);
      const key = card ? identityKey(card) : "";
      const available = key ? (ownedByIdentity.get(key) ?? 0) : 0;
      const used = Math.min(row.count, available);
      if (key) ownedByIdentity.set(key, available - used);
      const short = row.count - used;
      return { ...row, owned: used, short, status: short === 0 ? "have" : "need" };
    });
  }
  return compared;
}

export function comparisonSummary(lines: Record<DeckSectionId, ComparedLine[]>): { owned: number; needed: number } {
  let owned = 0;
  let needed = 0;
  for (const section of DECK_SECTIONS) {
    for (const line of lines[section.id]) {
      owned += line.owned;
      needed += line.short;
    }
  }
  return { owned, needed };
}

// One row per card, adding up what each section is still short of.
export function neededCards(lines: Record<DeckSectionId, ComparedLine[]>): DeckCard[] {
  const counts = new Map<string, number>();
  for (const section of DECK_SECTIONS) {
    for (const line of lines[section.id]) {
      if (line.short > 0) counts.set(line.cardId, (counts.get(line.cardId) ?? 0) + line.short);
    }
  }
  return [...counts].map(([cardId, count]) => ({ cardId, count }));
}

export function neededText(rows: readonly DeckCard[], catalogCards: readonly DeckCardRef[]): string {
  const byId = new Map(catalogCards.map((card) => [card.id, card]));
  return rows
    .map(({ cardId, count }) => {
      const card = byId.get(cardId);
      if (!card) return `${count} ${cardId}`;
      const name = card.subtitle ? `${card.name}, ${card.subtitle}` : card.name;
      return `${count} ${name} (${card.cardCode})`;
    })
    .join("\n");
}
