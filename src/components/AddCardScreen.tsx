"use client";

import { useMemo, useState } from "react";
import { addCollectionCopies } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { SelectedCardHeading } from "@/components/SelectedCardHeading";
import { PageHeader } from "@/components/PageHeader";
import { cards } from "@/lib/catalog";
import { MAX_ADD } from "@/lib/backup";

const RESULT_LIMIT = 40;

export function AddCardScreen() {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const needle = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!needle) return [];
    return cards.filter((card) => card.name.toLowerCase().includes(needle)).slice(0, RESULT_LIMIT);
  }, [needle]);
  const selected = cards.find((card) => card.id === selectedId) ?? null;

  function pick(id: string) {
    setSelectedId(id);
    setQuantity(1);
    setError("");
  }

  function clearPick() {
    setSelectedId(null);
    setQuantity(1);
    setError("");
  }

  async function confirm() {
    if (!selected || saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    const result = await addCollectionCopies(selected.id, quantity);
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(`Added ${quantity} · ${selected.name}. You now have ${result.data.count}.`);
    setSelectedId(null);
    setQuantity(1);
    setQuery("");
  }

  return (
    <>
      <PageHeader eyebrow="Catalog" title="Add a card" lede="Search by name, choose how many, then confirm." />
      <div className="panel stack">
        {message ? <p className="ok">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
        {selected ? (
          <div className="stack confirm-card">
            <div className="sheet-head">
              <SelectedCardHeading
                name={selected.name}
                image={selected.image}
                landscape={selected.orientation === "landscape"}
              />
              <button type="button" className="sheet-close" onClick={clearPick} aria-label="Close without saving">
                ×
              </button>
            </div>
            <p className="muted">{selected.cardCode}</p>
            <CountStepper label="Copies to add" value={quantity} min={1} max={MAX_ADD} onChange={setQuantity} />
            <button type="button" className="button primary" onClick={() => void confirm()} disabled={saving}>
              {saving ? "Saving…" : "Confirm"}
            </button>
          </div>
        ) : (
          <>
            <input
              className="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setMessage("");
              }}
              placeholder="Search by name"
              aria-label="Search by name"
            />
            {needle && matches.length === 0 ? <p className="status">No cards match that name.</p> : null}
            <ul className="list">
              {matches.map((card) => (
                <li key={card.id}>
                  <button type="button" className="row pick-row" onClick={() => pick(card.id)}>
                    <span>
                      <CardImage src={card.image} alt="" sizes="72px" landscape={card.orientation === "landscape"} />
                    </span>
                    <span>
                      <h2>{card.name}</h2>
                      <p className="muted">{[card.subtitle, card.cardCode].filter(Boolean).join(" · ")}</p>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
