"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createEmptyDeck, importDeckList, removeDeck } from "@/app/actions/decks";
import { PageHeader } from "@/components/PageHeader";
import { DECK_SECTIONS, totalCards, type StoredDeck } from "@/lib/deck";

export function DecksHome({ decks }: { decks: StoredDeck[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setMessage("");
    const result = await createEmptyDeck();
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.push(`/decks/${result.data.id}`);
    router.refresh();
  }

  async function importList() {
    setBusy(true);
    setMessage("");
    const result = await importDeckList(text);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.push(`/decks/${result.data.id}`);
    router.refresh();
  }

  async function remove(deck: StoredDeck) {
    // ponytail: native confirm dialog; swap for an in-page dialog if it needs styling.
    if (!window.confirm(`Delete "${deck.name}"? This cannot be undone.`)) return;
    setBusy(true);
    setMessage("");
    const result = await removeDeck(deck.id);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.refresh();
  }

  return (
    <>
      <PageHeader
        eyebrow="Your lists"
        title="Decks"
        lede="Build a deck, share the link, or import one and see what you already own."
      />
      <div className="panel stack">
        <button type="button" className="button primary" onClick={() => void create()} disabled={busy}>
          New deck
        </button>
        {decks.length === 0 ? <p className="muted">No decks yet.</p> : null}
        <ul className="deck-list">
          {decks.map((deck) => (
            <li key={deck.id} className="deck-item">
              <Link className="deck-link" href={`/decks/${deck.id}`}>
                <span>{deck.name}</span>
                <span className="muted">{totalCards(deck.sections)} cards</span>
              </Link>
              <button
                type="button"
                className="deck-trash"
                onClick={() => void remove(deck)}
                disabled={busy}
                aria-label={`Delete ${deck.name}`}
                title="Delete deck"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M4.5 7h15M9.5 7V5.2h5V7M6.5 7l.9 12.3h9.2L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
        <label>
          Import a deck
          <textarea
            className="note"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={"Legend:\n1 Yasuo, Unforgiven\n\nMainDeck:\n3 Charm"}
            aria-label="Deck list"
          />
        </label>
        <p className="muted">
          Use a Piltover Archive list. Sections: {DECK_SECTIONS.map((section) => section.label).join(", ")}.
        </p>
        <button type="button" className="button" onClick={() => void importList()} disabled={busy || text.trim() === ""}>
          Import and compare
        </button>
        {message ? <p className="error">{message}</p> : null}
      </div>
    </>
  );
}
