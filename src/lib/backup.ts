import type { CollectionEntry } from "./types";

export const BACKUP_FORMAT = "riftbound-keeper-collection";
export const BACKUP_VERSION = 1;
export const MAX_COUNT = 9999;
export const MAX_NOTE_LENGTH = 500;
export const MAX_ADD = 99;

const CARD_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export type BackupFile = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  cards: CollectionEntry[];
};

export function buildBackup(cards: CollectionEntry[], exportedAt: string): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    cards: cards.map((card) => ({
      id: card.id,
      count: card.count,
      storageNote: card.storageNote,
    })),
  };
}

export function parseBackup(value: unknown): CollectionEntry[] {
  if (!value || typeof value !== "object") {
    throw new Error("This file is not a Riftbound Keeper collection backup.");
  }
  const record = value as Record<string, unknown>;
  if (record.format !== BACKUP_FORMAT || record.version !== BACKUP_VERSION) {
    throw new Error("This file is not a Riftbound Keeper collection backup.");
  }
  if (!Array.isArray(record.cards)) {
    throw new Error("The backup is missing its card list.");
  }
  if (record.cards.length > 20000) {
    throw new Error("That backup has too many rows.");
  }
  const byId = new Map<string, CollectionEntry>();
  for (const item of record.cards) {
    const entry = parseEntry(item);
    byId.set(entry.id, entry);
  }
  return [...byId.values()];
}

function parseEntry(value: unknown): CollectionEntry {
  if (!value || typeof value !== "object") {
    throw new Error("A row in the backup is not an object.");
  }
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !CARD_ID.test(record.id)) {
    throw new Error("A row in the backup has a card id this app cannot store.");
  }
  if (typeof record.count !== "number" || !Number.isInteger(record.count) || record.count < 0 || record.count > MAX_COUNT) {
    throw new Error(`The count for ${record.id} must be a whole number from 0 to ${MAX_COUNT}.`);
  }
  if (typeof record.storageNote !== "string" || record.storageNote.length > MAX_NOTE_LENGTH) {
    throw new Error(`The storage note for ${record.id} must be text of at most ${MAX_NOTE_LENGTH} characters.`);
  }
  return { id: record.id, count: record.count, storageNote: record.storageNote };
}

export function isCardId(value: string): boolean {
  return CARD_ID.test(value);
}
