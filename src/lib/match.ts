import { DHASH_BITS, hammingHex } from "./dhash";
import type { Card } from "./types";

export const AUTO_ACCEPT_MAX_DISTANCE = 36;
export const AUTO_ACCEPT_MIN_GAP = 18;
export const CANDIDATE_COUNT = 5;

export type RankedCard = {
  card: Card;
  distance: number;
};

export function rankByHash(hash: string, cards: readonly Card[]): RankedCard[] {
  const ranked: RankedCard[] = [];
  for (const card of cards) {
    if (!card.hash) continue;
    ranked.push({ card, distance: hammingHex(hash, card.hash) });
  }
  ranked.sort(
    (left, right) =>
      left.distance - right.distance ||
      left.card.name.localeCompare(right.card.name) ||
      left.card.cardCode.localeCompare(right.card.cardCode),
  );
  return ranked;
}

export function isClearMatch(ranked: readonly RankedCard[]): boolean {
  const best = ranked[0];
  if (!best || best.distance > AUTO_ACCEPT_MAX_DISTANCE) return false;
  const second = ranked[1];
  const gap = second ? second.distance - best.distance : DHASH_BITS;
  return gap >= AUTO_ACCEPT_MIN_GAP;
}

export function closenessLabel(distance: number): string {
  if (distance <= 20) return "Very close";
  if (distance <= 48) return "Possible";
  return "Weak";
}
