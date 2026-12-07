"use server";

import { auth } from "@/auth";
import { cards } from "@/lib/catalog";
import { listEntries } from "@/lib/collection-store";
import { DECK_SECTIONS, normalizeSections, parseDeckList, type DeckSections } from "@/lib/deck";
import { createDeck, deleteDeck, updateDeck, type StoredDeck } from "@/lib/deck-store";
import type { CollectionEntry } from "@/lib/types";

export type ActionOk<T> = { ok: true; data: T };
export type ActionFail = { ok: false; message: string };
export type ActionResult<T> = ActionOk<T> | ActionFail;

async function userId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

function fail(error: unknown): ActionFail {
  return { ok: false, message: error instanceof Error ? error.message : "The request failed." };
}

const catalogRefs = cards.map((card) => ({
  id: card.id,
  name: card.name,
  subtitle: card.subtitle,
  cardCode: card.cardCode,
  type: card.type,
  collectorNumber: card.collectorNumber,
  setId: card.set.id,
}));

export async function createEmptyDeck(): Promise<ActionResult<StoredDeck>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    return { ok: true, data: await createDeck(id, "Untitled deck") };
  } catch (error) {
    return fail(error);
  }
}

export async function importDeckList(text: string): Promise<ActionResult<StoredDeck>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    if (text.length > 200_000) return { ok: false, message: "That deck list is too large." };
    const draft = parseDeckList(text, catalogRefs);
    return { ok: true, data: await createDeck(id, draft.name, draft.sections) };
  } catch (error) {
    return fail(error);
  }
}

function knownSections(sections: DeckSections): DeckSections {
  const known = new Set(catalogRefs.map((card) => card.id));
  const normalized = normalizeSections(sections);
  for (const section of DECK_SECTIONS) {
    for (const row of normalized[section.id]) {
      if (!known.has(row.cardId)) throw new Error(`No card matches ${row.cardId}.`);
    }
  }
  return normalized;
}

export async function saveDeck(
  deckId: string,
  name: string,
  sections: DeckSections,
): Promise<ActionResult<StoredDeck>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    const saved = await updateDeck(id, deckId, { name, sections: knownSections(sections) });
    if (!saved) return { ok: false, message: "That deck is not on this account." };
    return { ok: true, data: saved };
  } catch (error) {
    return fail(error);
  }
}

export async function removeDeck(deckId: string): Promise<ActionResult<true>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    const removed = await deleteDeck(id, deckId);
    if (!removed) return { ok: false, message: "That deck is not on this account." };
    return { ok: true, data: true };
  } catch (error) {
    return fail(error);
  }
}

export async function loadCollectionCounts(): Promise<ActionResult<Pick<CollectionEntry, "id" | "count">[]>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    const entries = await listEntries(id);
    return { ok: true, data: entries.map((entry) => ({ id: entry.id, count: entry.count })) };
  } catch (error) {
    return fail(error);
  }
}
