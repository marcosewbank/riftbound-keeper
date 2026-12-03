import type { PoolClient } from "pg";
import { isCardId, MAX_ADD, MAX_COUNT, MAX_NOTE_LENGTH } from "./backup";
import type { CollectionEntry } from "./types";
import { databaseMessage, query, withTransaction } from "./db";

type Row = {
  card_id: string;
  count: number;
  storage_note: string;
};

function toEntry(row: Row): CollectionEntry {
  return { id: row.card_id, count: row.count, storageNote: row.storage_note };
}

export async function listEntries(userId: string): Promise<CollectionEntry[]> {
  try {
    const result = await query<Row>(
      `SELECT card_id, count, storage_note
       FROM collections
       WHERE user_id = $1
       ORDER BY card_id`,
      [userId],
    );
    return result.rows.map(toEntry);
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function getEntry(userId: string, cardId: string): Promise<CollectionEntry | null> {
  if (!isCardId(cardId)) return null;
  try {
    const result = await query<Row>(
      `SELECT card_id, count, storage_note
       FROM collections
       WHERE user_id = $1 AND card_id = $2`,
      [userId, cardId],
    );
    return result.rows[0] ? toEntry(result.rows[0]) : null;
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function saveEntry(
  userId: string,
  cardId: string,
  count: number,
  storageNote: string,
): Promise<CollectionEntry | null> {
  if (!isCardId(cardId)) throw new Error("That card id cannot be stored.");
  if (!Number.isInteger(count) || count < 0 || count > MAX_COUNT) {
    throw new Error(`Count must be a whole number from 0 to ${MAX_COUNT}.`);
  }
  const note = storageNote.trim();
  if (note.length > MAX_NOTE_LENGTH) {
    throw new Error(`Storage note must be ${MAX_NOTE_LENGTH} characters or fewer.`);
  }
  try {
    if (count === 0 && note === "") {
      await query(`DELETE FROM collections WHERE user_id = $1 AND card_id = $2`, [userId, cardId]);
      return null;
    }
    const result = await query<Row>(
      `INSERT INTO collections (user_id, card_id, count, storage_note)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, card_id)
       DO UPDATE SET count = EXCLUDED.count, storage_note = EXCLUDED.storage_note
       RETURNING card_id, count, storage_note`,
      [userId, cardId, count, note],
    );
    return toEntry(result.rows[0]);
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function addCopies(userId: string, cardId: string, amount: number): Promise<CollectionEntry> {
  if (!isCardId(cardId)) throw new Error("That card id cannot be stored.");
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_ADD) {
    throw new Error(`Add between 1 and ${MAX_ADD} copies.`);
  }
  try {
    const result = await query<Row>(
      `INSERT INTO collections (user_id, card_id, count, storage_note)
       VALUES ($1, $2, $3, '')
       ON CONFLICT (user_id, card_id)
       DO UPDATE SET count = LEAST(collections.count + EXCLUDED.count, $4)
       RETURNING card_id, count, storage_note`,
      [userId, cardId, amount, MAX_COUNT],
    );
    return toEntry(result.rows[0]);
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function replaceEntries(userId: string, entries: CollectionEntry[]): Promise<void> {
  try {
    await withTransaction(async (client: PoolClient) => {
      await client.query(`DELETE FROM collections WHERE user_id = $1`, [userId]);
      for (const entry of entries) {
        if (entry.count === 0 && entry.storageNote.trim() === "") continue;
        await client.query(
          `INSERT INTO collections (user_id, card_id, count, storage_note)
           VALUES ($1, $2, $3, $4)`,
          [userId, entry.id, entry.count, entry.storageNote.trim()],
        );
      }
    });
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}
