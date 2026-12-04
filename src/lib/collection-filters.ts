import type { Card } from "./types";

export const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Showcase"];
export const COLOR_ORDER = ["Fury", "Calm", "Mind", "Body", "Order", "Chaos", "Colorless"];

export type GalleryFilters = {
  name: string;
  setId: string;
  rarity: string;
  colors: readonly string[];
  might: string;
};

/** A card matches when every active filter matches. Several colors match a card that has any one of them. */
export function cardMatchesFilters(card: Card, filters: GalleryFilters): boolean {
  if (filters.setId !== "all" && card.set.id !== filters.setId) return false;
  if (filters.rarity !== "all" && card.rarity !== filters.rarity) return false;
  if (filters.colors.length > 0 && !filters.colors.some((color) => card.domains.includes(color))) return false;
  if (filters.might !== "all" && card.might !== filters.might) return false;
  const needle = filters.name.trim().toLowerCase();
  if (needle && !card.name.toLowerCase().includes(needle)) return false;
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
