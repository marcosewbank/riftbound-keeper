"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { addCollectionCopies, loadEntry } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { PageHeader } from "@/components/PageHeader";
import { SelectedCardHeading } from "@/components/SelectedCardHeading";
import { useMounted } from "@/lib/use-mounted";
import { MAX_ADD } from "@/lib/backup";
import { cards, sets } from "@/lib/catalog";
import {
  byMight,
  cardMatchesFilters,
  COLOR_ORDER,
  orderedPresent,
  RARITY_ORDER,
  TYPE_FILTERS,
  type GalleryFilters,
} from "@/lib/collection-filters";
import { domainPaint } from "@/lib/domains";

const idleFilters: GalleryFilters = {
  name: "",
  setId: "all",
  rarity: "all",
  colors: [],
  might: "all",
  rules: "",
  query: "",
  type: "all",
};

export function CatalogBrowser() {
  const [filters, setFilters] = useState<GalleryFilters>(idleFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [ownedCount, setOwnedCount] = useState<number | null>(null);
  const [quantityReady, setQuantityReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const quantityRequest = useRef(0);
  const openIdRef = useRef<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const mounted = useMounted();
  const toolsRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(() => {
    return cards
      .filter((card) => cardMatchesFilters(card, filters))
      .slice()
      .sort((left, right) => left.name.localeCompare(right.name) || left.cardCode.localeCompare(right.cardCode));
  }, [filters]);

  const facets = useMemo(() => {
    const rarities = new Set<string>();
    const colors = new Set<string>();
    const mights = new Set<string>();
    for (const card of cards) {
      rarities.add(card.rarity);
      for (const color of card.domains) colors.add(color);
      if (card.might) mights.add(card.might);
    }
    return {
      rarities: orderedPresent(RARITY_ORDER, rarities),
      colors: orderedPresent(COLOR_ORDER, colors),
      mights: [...mights].sort(byMight),
    };
  }, []);

  function closeSheet() {
    openIdRef.current = null;
    quantityRequest.current += 1;
    setOpenId(null);
    setOwnedCount(null);
    setQuantity(1);
    setQuantityReady(false);
  }

  function openCard(id: string) {
    if (openIdRef.current === id) return;
    openIdRef.current = id;
    setOpenId(id);
    const request = ++quantityRequest.current;
    setOwnedCount(null);
    setQuantity(1);
    setQuantityReady(false);
    setNotice("");
    setError("");
    void loadEntry(id).then((result) => {
      if (quantityRequest.current !== request) return;
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOwnedCount(result.data.entry?.count ?? 0);
      setQuantity(1);
      setQuantityReady(true);
    });
  }

  useEffect(() => {
    if (!openId) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (sheetRef.current?.contains(target)) return;
      const tile = document.querySelector(`[data-catalog="${openId}"]`);
      if (tile?.contains(target)) return;
      closeSheet();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openId]);

  async function confirmAdd() {
    if (!openId || saving || !quantityReady) return;
    setSaving(true);
    setNotice("");
    setError("");
    const result = await addCollectionCopies(openId, quantity);
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setOwnedCount(result.data.count);
    setQuantity(1);
    setNotice(`Added ${quantity}. You now have ${result.data.count}.`);
  }

  useEffect(() => {
    if (!filtersOpen) return;
    function onPointerDown(event: PointerEvent) {
      const tools = toolsRef.current;
      if (tools && event.target instanceof Node && tools.contains(event.target)) return;
      setFiltersOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [filtersOpen]);

  function toggleColor(color: string) {
    setFilters((current) => {
      const colors = current.colors.includes(color)
        ? current.colors.filter((item) => item !== color)
        : [...current.colors, color];
      return { ...current, colors };
    });
  }

  const activeFilters =
    (filters.name.trim() ? 1 : 0) +
    (filters.setId !== "all" ? 1 : 0) +
    (filters.rarity !== "all" ? 1 : 0) +
    (filters.type !== "all" ? 1 : 0) +
    (filters.colors.length > 0 ? 1 : 0) +
    (filters.might !== "all" ? 1 : 0);
  const openCardRecord = openId ? (cards.find((card) => card.id === openId) ?? null) : null;

  return (
    <>
      <PageHeader
        eyebrow="Official gallery"
        title="Catalog"
        lede={`${visible.length} of ${cards.length} cards`}
      />
      <div className="panel">
        <input
          className="search"
          value={filters.query ?? ""}
          onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
          placeholder="Search name or rules"
          aria-label="Search name or rules"
        />
        <div className="collection-tools" ref={toolsRef}>
          <button
            type="button"
            className="button"
            aria-expanded={filtersOpen}
            aria-controls="catalog-filters"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            {activeFilters > 0 ? `Filters · ${activeFilters}` : "Filters"}
          </button>
          <Link className="button" href="/">Collection</Link>
          {filtersOpen ? (
            <div className="filter-menu" id="catalog-filters">
              <input
                className="search"
                value={filters.name}
                onChange={(event) => setFilters((current) => ({ ...current, name: event.target.value }))}
                placeholder="Search by name"
                aria-label="Search by name"
              />
              <FilterRow label="Set">
                <FilterChip pressed={filters.setId === "all"} onClick={() => setFilters((current) => ({ ...current, setId: "all" }))}>
                  All
                </FilterChip>
                {sets.map((set) => (
                  <FilterChip
                    key={set.id}
                    pressed={filters.setId === set.id}
                    onClick={() => setFilters((current) => ({ ...current, setId: set.id }))}
                  >
                    {set.name}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label="Type">
                <FilterChip pressed={filters.type === "all"} onClick={() => setFilters((current) => ({ ...current, type: "all" }))}>
                  All
                </FilterChip>
                {TYPE_FILTERS.map((type) => (
                  <FilterChip
                    key={type.id}
                    pressed={filters.type === type.id}
                    onClick={() => setFilters((current) => ({ ...current, type: type.id }))}
                  >
                    {type.label}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label="Rarity">
                <FilterChip pressed={filters.rarity === "all"} onClick={() => setFilters((current) => ({ ...current, rarity: "all" }))}>
                  All
                </FilterChip>
                {facets.rarities.map((rarity) => (
                  <FilterChip
                    key={rarity}
                    pressed={filters.rarity === rarity}
                    onClick={() => setFilters((current) => ({ ...current, rarity }))}
                  >
                    {rarity}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label="Color">
                {facets.colors.map((color) => (
                  <FilterChip key={color} pressed={filters.colors.includes(color)} onClick={() => toggleColor(color)}>
                    <span className="color-dot" style={{ background: domainPaint([color]) }} />
                    {color}
                  </FilterChip>
                ))}
              </FilterRow>
              <FilterRow label="Might">
                <FilterChip pressed={filters.might === "all"} onClick={() => setFilters((current) => ({ ...current, might: "all" }))}>
                  All
                </FilterChip>
                {facets.mights.map((might) => (
                  <FilterChip
                    key={might}
                    pressed={filters.might === might}
                    onClick={() => setFilters((current) => ({ ...current, might }))}
                  >
                    {might}
                  </FilterChip>
                ))}
              </FilterRow>
              {activeFilters > 0 ? (
                <p>
                  <button
                    type="button"
                    className="button full"
                    onClick={() => setFilters((current) => ({ ...idleFilters, query: current.query }))}
                  >
                    Clear filters
                  </button>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        {visible.length === 0 ? <p className="status">No cards match.</p> : null}
        <ul className="gallery">
          {visible.map((card) => (
            <li
              key={card.id}
              className={openId === card.id ? "gallery-tile open" : "gallery-tile"}
              data-catalog={card.id}
              onMouseEnter={() => openCard(card.id)}
            >
              <button type="button" className="gallery-hit" aria-label={card.name} onClick={() => openCard(card.id)}>
                <CardImage src={card.image} alt="" sizes="46vw" landscape={card.orientation === "landscape"} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {mounted && openCardRecord
        ? createPortal(
            <div className="catalog-dock" ref={sheetRef}>
              <div className="scan-sheet" role="dialog" aria-label={`Add ${openCardRecord.name}`}>
                {quantityReady && ownedCount !== null ? (
                  <>
                    <p className="owned-line">You have {ownedCount}</p>
                    <p className="sheet-label">Copies to add</p>
                    <CountStepper label="Copies to add" value={quantity} min={1} max={MAX_ADD} onChange={setQuantity} />
                  </>
                ) : (
                  <p className="muted">Checking your copies…</p>
                )}
                <button type="button" className="button primary" onClick={() => void confirmAdd()} disabled={saving || !quantityReady}>
                  {saving ? "Saving…" : "Confirm"}
                </button>
                {notice ? <p className="ok">{notice}</p> : null}
                {error ? (
                  <p className="error">
                    {error}{" "}
                    {error === "You need to sign in." ? <Link href="/login?next=/catalog">Sign in</Link> : null}
                  </p>
                ) : null}
                <div className="sheet-head">
                  <SelectedCardHeading
                    name={openCardRecord.name}
                    image={openCardRecord.image}
                    landscape={openCardRecord.orientation === "landscape"}
                  />
                  <Link className="button" href={`/card/${openCardRecord.id}`}>
                    Info
                  </Link>
                  <button type="button" className="sheet-close" onClick={closeSheet} aria-label="Close">
                    ×
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="filter-block">
      <p className="filter-label">{label}</p>
      <div className="chips" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
