"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { removeDeck, saveDeck } from "@/app/actions/decks";
import { CardImage } from "@/components/CardImage";
import { PageHeader } from "@/components/PageHeader";
import { cards } from "@/lib/catalog";
import {
  compareDeck,
  comparisonSummary,
  DECK_SECTIONS,
  parseDeckList,
  totalCards,
  type ComparedLine,
  type DeckSectionId,
  type DeckSections,
  type StoredDeck,
} from "@/lib/deck";

const catalogRefs = cards.map((card) => ({
  id: card.id,
  name: card.name,
  subtitle: card.subtitle,
  cardCode: card.cardCode,
  type: card.type,
  collectorNumber: card.collectorNumber,
  setId: card.set.id,
}));

const byId = new Map(cards.map((card) => [card.id, card]));

export function DeckBoard({
  deck,
  collection,
  canEdit,
}: {
  deck: StoredDeck;
  collection: { id: string; count: number }[] | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(deck.name);
  const [sections, setSections] = useState<DeckSections>(deck.sections);
  const [shareId, setShareId] = useState(deck.shareId);
  const [addTo, setAddTo] = useState<DeckSectionId>("deck");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importText, setImportText] = useState("");

  const compared = useMemo(
    () => (collection ? compareDeck(sections, collection, catalogRefs) : null),
    [collection, sections],
  );
  const summary = compared ? comparisonSummary(compared) : null;
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    return cards
      .filter((card) => card.name.toLowerCase().includes(needle) || (card.subtitle ?? "").toLowerCase().includes(needle))
      .slice(0, 8);
  }, [query]);

  function addCard(cardId: string) {
    setSections((current) => {
      const rows = current[addTo];
      const existing = rows.find((row) => row.cardId === cardId);
      const next = existing
        ? rows.map((row) => (row.cardId === cardId ? { ...row, count: Math.min(99, row.count + 1) } : row))
        : [...rows, { cardId, count: 1 }];
      return { ...current, [addTo]: next };
    });
    setQuery("");
  }

  function setCount(section: DeckSectionId, cardId: string, count: number) {
    setSections((current) => ({
      ...current,
      [section]: current[section].flatMap((row) => {
        if (row.cardId !== cardId) return [row];
        if (count < 1) return [];
        return [{ ...row, count: Math.min(99, count) }];
      }),
    }));
  }

  function importCards() {
    let draft;
    try {
      draft = parseDeckList(importText, catalogRefs, addTo);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That list could not be read.");
      return;
    }
    setSections((current) => {
      const next = { ...current };
      for (const section of DECK_SECTIONS) {
        const rows = [...next[section.id]];
        for (const added of draft.sections[section.id]) {
          const index = rows.findIndex((row) => row.cardId === added.cardId);
          if (index === -1) rows.push(added);
          else rows[index] = { ...rows[index], count: Math.min(99, rows[index].count + added.count) };
        }
        next[section.id] = rows;
      }
      return next;
    });
    setImportText("");
    setMessage(`Added ${totalCards(draft.sections)} cards. Save to keep them.`);
  }

  async function save() {
    setBusy(true);
    setMessage("");
    const result = await saveDeck(deck.id, name, sections);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return false;
    }
    setShareId(result.data.shareId);
    setMessage("Saved.");
    router.refresh();
    return true;
  }

  // The export page reads the saved deck, so save before leaving.
  async function exportNeeded() {
    if (await save()) router.push(`/decks/${deck.id}/needed`);
  }

  async function copyLink() {
    const url = `${window.location.origin}/decks/share/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setMessage(url);
    }
  }

  async function destroy() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    const result = await removeDeck(deck.id);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.push("/decks");
    router.refresh();
  }

  return (
    <>
      <PageHeader
        eyebrow={canEdit ? "Deck" : "Shared deck"}
        title={canEdit ? "Edit deck" : deck.name}
        lede={summary ? `${summary.owned} owned · ${summary.needed} still needed` : "Sign in to compare this deck with your collection."}
      />
      <div className="panel stack">
        {canEdit ? (
          <label>
            Name
            <input className="text-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} />
          </label>
        ) : null}
        {canEdit ? (
          <div className="stack">
            <label>
              Add to
              <select className="text-input" value={addTo} onChange={(event) => setAddTo(event.target.value as DeckSectionId)}>
                {DECK_SECTIONS.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.label}
                  </option>
                ))}
              </select>
            </label>
            <input
              className="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search cards to add"
              aria-label="Search cards to add"
            />
            {matches.length > 0 ? (
              <ul className="deck-matches">
                {matches.map((card) => (
                  <li key={card.id}>
                    <button type="button" className="deck-match" onClick={() => addCard(card.id)}>
                      {card.name}
                      {card.subtitle ? `, ${card.subtitle}` : ""} <span className="muted">{card.type}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <details className="deck-import">
              <summary>Import a list</summary>
              <textarea
                className="note"
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder={"3 Charm\n2 OGN-012\n\nRunes:\n6 Fury Rune"}
                aria-label="Cards to import"
              />
              <p className="muted">Lines without a section header go to {DECK_SECTIONS.find((section) => section.id === addTo)?.label}.</p>
              <button type="button" className="button" onClick={importCards} disabled={importText.trim() === ""}>
                Add cards
              </button>
            </details>
          </div>
        ) : null}
        {DECK_SECTIONS.map((section) => {
          const rows = compared ? compared[section.id] : sections[section.id].map((row) => ({ ...row, owned: 0, short: row.count, status: "need" as const }));
          return (
            <section key={section.id} className="deck-section">
              <h2>
                {section.label} <span className="muted">{rows.reduce((sum, row) => sum + row.count, 0)}</span>
              </h2>
              {rows.length === 0 ? <p className="muted">None yet.</p> : null}
              <ul className="deck-rows">
                {rows.map((row) => (
                  <DeckRow
                    key={`${section.id}-${row.cardId}`}
                    row={row}
                    highlighted={collection !== null}
                    canEdit={canEdit}
                    onCount={(count) => setCount(section.id, row.cardId, count)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
        <div className="deck-actions">
          {canEdit ? (
            <button type="button" className="button primary" onClick={() => void save()} disabled={busy}>
              Save
            </button>
          ) : null}
          {canEdit && summary && summary.needed > 0 ? (
            <button type="button" className="button" onClick={() => void exportNeeded()} disabled={busy}>
              Export needed cards
            </button>
          ) : null}
          <button type="button" className="button" onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy share link"}
          </button>
          {canEdit ? (
            <Link className="button" href={`/decks/share/${shareId}`}>
              Open share
            </Link>
          ) : null}
          {!canEdit && collection === null ? (
            <Link className="button" href={`/login?next=/decks/share/${shareId}`}>
              Sign in to compare
            </Link>
          ) : null}
          {canEdit ? (
            <button type="button" className="button" onClick={() => void destroy()} disabled={busy}>
              {confirmDelete ? "Delete this deck" : "Delete"}
            </button>
          ) : null}
        </div>
        {message ? <p className={message === "Saved." || message.startsWith("Added ") ? "ok" : "error"}>{message}</p> : null}
      </div>
    </>
  );
}

function DeckRow({
  row,
  highlighted,
  canEdit,
  onCount,
}: {
  row: ComparedLine;
  highlighted: boolean;
  canEdit: boolean;
  onCount: (count: number) => void;
}) {
  const card = byId.get(row.cardId);
  const label = card ? (card.subtitle ? `${card.name}, ${card.subtitle}` : card.name) : row.cardId;
  const mark = !highlighted ? null : row.status === "have" ? "Owned" : row.owned > 0 ? `Have ${row.owned}, need ${row.short} more` : `Need ${row.short}`;
  return (
    <li className={highlighted ? `deck-row ${row.status}` : "deck-row"}>
      <Link href={`/card/${row.cardId}`} aria-label={label}>
        {card ? (
          <CardImage src={card.image} alt="" sizes="48px" landscape={card.orientation === "landscape"} />
        ) : (
          <span className="art" />
        )}
      </Link>
      <span>
        <span className="deck-name">{label}</span>
        {mark ? <span className="deck-mark">{mark}</span> : null}
      </span>
      {canEdit ? (
        <span className="deck-count">
          <button type="button" onClick={() => onCount(row.count - 1)} aria-label={`Remove one ${label}`}>
            −
          </button>
          <span>{row.count}</span>
          <button type="button" onClick={() => onCount(row.count + 1)} aria-label={`Add one ${label}`}>
            +
          </button>
        </span>
      ) : (
        <span className="deck-count quiet">{row.count}</span>
      )}
    </li>
  );
}
