import { randomBytes, randomUUID } from "node:crypto";
import { databaseMessage, query } from "./db";
import { cleanDeckName, emptySections, normalizeSections, type DeckSections, type StoredDeck } from "./deck";

export type { StoredDeck };

type DeckRow = {
  id: string;
  owner_id: string;
  name: string;
  share_id: string;
  sections: unknown;
  updated_at: Date | string;
};

function toDeck(row: DeckRow): StoredDeck {
  const updated = row.updated_at instanceof Date ? row.updated_at : new Date(row.updated_at);
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    shareId: row.share_id,
    sections: normalizeSections(row.sections),
    updatedAt: updated.toISOString(),
  };
}

function newShareId(): string {
  return randomBytes(9).toString("base64url");
}

export async function listDecks(ownerId: string): Promise<StoredDeck[]> {
  try {
    const result = await query<DeckRow>(
      `SELECT id, owner_id, name, share_id, sections, updated_at
       FROM decks
       WHERE owner_id = $1
       ORDER BY updated_at DESC, name`,
      [ownerId],
    );
    return result.rows.map(toDeck);
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function createDeck(ownerId: string, name: string, sections: DeckSections = emptySections()): Promise<StoredDeck> {
  try {
    const result = await query<DeckRow>(
      `INSERT INTO decks (id, owner_id, name, share_id, sections)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, owner_id, name, share_id, sections, updated_at`,
      [randomUUID(), ownerId, cleanDeckName(name), newShareId(), JSON.stringify(normalizeSections(sections))],
    );
    return toDeck(result.rows[0]);
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function getOwnedDeck(ownerId: string, deckId: string): Promise<StoredDeck | null> {
  try {
    const result = await query<DeckRow>(
      `SELECT id, owner_id, name, share_id, sections, updated_at
       FROM decks
       WHERE id = $1 AND owner_id = $2`,
      [deckId, ownerId],
    );
    return result.rows[0] ? toDeck(result.rows[0]) : null;
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function getSharedDeck(shareId: string): Promise<StoredDeck | null> {
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(shareId)) return null;
  try {
    const result = await query<DeckRow>(
      `SELECT id, owner_id, name, share_id, sections, updated_at
       FROM decks
       WHERE share_id = $1`,
      [shareId],
    );
    return result.rows[0] ? toDeck(result.rows[0]) : null;
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function updateDeck(
  ownerId: string,
  deckId: string,
  input: { name: string; sections: DeckSections },
): Promise<StoredDeck | null> {
  try {
    const result = await query<DeckRow>(
      `UPDATE decks
       SET name = $3, sections = $4::jsonb, updated_at = NOW()
       WHERE id = $1 AND owner_id = $2
       RETURNING id, owner_id, name, share_id, sections, updated_at`,
      [deckId, ownerId, cleanDeckName(input.name), JSON.stringify(normalizeSections(input.sections))],
    );
    return result.rows[0] ? toDeck(result.rows[0]) : null;
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}

export async function deleteDeck(ownerId: string, deckId: string): Promise<boolean> {
  try {
    const result = await query(
      `DELETE FROM decks WHERE id = $1 AND owner_id = $2`,
      [deckId, ownerId],
    );
    return result.rowCount === 1;
  } catch (error) {
    throw new Error(databaseMessage(error));
  }
}
