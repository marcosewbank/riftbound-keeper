import raw from "../../data/catalog.json";
import type { Card, CatalogFile } from "./types";

export const catalog = raw as CatalogFile;
export const cards: Card[] = catalog.cards;
export const sets = catalog.sets;

const byId = new Map(cards.map((card) => [card.id, card]));

export function getCard(id: string): Card | undefined {
  return byId.get(id);
}

export function hashedCardCount(): number {
  return cards.reduce((count, card) => count + (card.hash ? 1 : 0), 0);
}
