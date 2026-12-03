"use server";

import { auth } from "@/auth";
import { buildBackup, parseBackup, type BackupFile } from "@/lib/backup";
import { addCopies, getEntry, listEntries, replaceEntries, saveEntry } from "@/lib/collection-store";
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

export async function loadCollection(): Promise<ActionResult<CollectionEntry[]>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    return { ok: true, data: await listEntries(id) };
  } catch (error) {
    return fail(error);
  }
}

export async function loadEntry(cardId: string): Promise<ActionResult<{ signedIn: boolean; entry: CollectionEntry | null }>> {
  try {
    const id = await userId();
    if (!id) return { ok: true, data: { signedIn: false, entry: null } };
    return { ok: true, data: { signedIn: true, entry: await getEntry(id, cardId) } };
  } catch (error) {
    return fail(error);
  }
}

export async function saveCollectionEntry(
  cardId: string,
  count: number,
  storageNote: string,
): Promise<ActionResult<CollectionEntry | null>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    return { ok: true, data: await saveEntry(id, cardId, count, storageNote) };
  } catch (error) {
    return fail(error);
  }
}

export async function addCollectionCopies(cardId: string, amount: number): Promise<ActionResult<CollectionEntry>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    return { ok: true, data: await addCopies(id, cardId, amount) };
  } catch (error) {
    return fail(error);
  }
}

export async function exportCollection(): Promise<ActionResult<BackupFile>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    const entries = await listEntries(id);
    return { ok: true, data: buildBackup(entries, new Date().toISOString()) };
  } catch (error) {
    return fail(error);
  }
}

export async function importCollection(json: string): Promise<ActionResult<{ cards: number; copies: number }>> {
  try {
    const id = await userId();
    if (!id) return { ok: false, message: "You need to sign in." };
    if (json.length > 2_000_000) return { ok: false, message: "That file is too large." };
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return { ok: false, message: "That file is not valid JSON." };
    }
    const entries = parseBackup(parsed);
    await replaceEntries(id, entries);
    const copies = entries.reduce((sum, entry) => sum + entry.count, 0);
    return { ok: true, data: { cards: entries.length, copies } };
  } catch (error) {
    return fail(error);
  }
}
