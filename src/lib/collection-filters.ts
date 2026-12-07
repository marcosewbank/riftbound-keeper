import type { Card } from "./types";

export const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Showcase"];
export const COLOR_ORDER = ["Fury", "Calm", "Mind", "Body", "Order", "Chaos", "Colorless"];
export const TYPE_FILTERS = [
  { id: "spell", label: "Spell" },
  { id: "unit", label: "Unit" },
  { id: "champion", label: "Champion" },
  { id: "legend", label: "Legend" },
] as const;

export type GalleryFilters = {
  name: string;
  setId: string;
  rarity: string;
  colors: readonly string[];
  might: string;
  rules?: string;
  /** Matches the card name or its rules text. */
  query?: string;
  /** spell, unit, champion, legend, or all. A card matches when its type contains that word. */
  type?: string;
};

/** A card matches when every active filter matches. Several colors match a card that has any one of them. */
export function cardMatchesFilters(card: Card, filters: GalleryFilters): boolean {
  if (filters.setId !== "all" && card.set.id !== filters.setId) return false;
  if (filters.rarity !== "all" && card.rarity !== filters.rarity) return false;
  if (filters.colors.length > 0 && !filters.colors.some((color) => card.domains.includes(color))) return false;
  if (filters.might !== "all" && card.might !== filters.might) return false;
  const cardType = (filters.type ?? "all").toLowerCase();
  if (cardType !== "all" && !card.type.toLowerCase().includes(cardType)) return false;
  const needle = filters.name.trim().toLowerCase();
  if (needle && !card.name.toLowerCase().includes(needle)) return false;
  const rules = (filters.rules ?? "").trim().toLowerCase();
  if (rules && !card.rulesText.toLowerCase().includes(rules)) return false;
  const query = (filters.query ?? "").trim().toLowerCase();
  if (query && !card.name.toLowerCase().includes(query) && !card.rulesText.toLowerCase().includes(query)) return false;
  return true;
}

export function orderedPresent(order: readonly string[], present: Iterable<string>): string[] {
  const values = new Set(present);
  const known = order.filter((item) => values.has(item));
  const extra = [...values].filter((item) => !order.includes(item)).sort();
  return [...known, ...extra];
}

export function byMight(left: string, right: string): number {
  return Number(left) - Number(right) || left.localeCompare(right);
}
