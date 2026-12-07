"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { loadCollection, saveCollectionEntry } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { PageHeader } from "@/components/PageHeader";
import { MAX_COUNT } from "@/lib/backup";
import { getCard, sets } from "@/lib/catalog";
import {
  byMight,
  cardMatchesFilters,
  COLOR_ORDER,
  orderedPresent,
  RARITY_ORDER,
  type GalleryFilters,
} from "@/lib/collection-filters";
import { domainPaint } from "@/lib/domains";
import type { CollectionEntry } from "@/lib/types";

const idleFilters: GalleryFilters = { name: "", setId: "all", rarity: "all", colors: [], might: "all" };

export function CollectionHome() {
  const { data } = useSession();
  const userId = data?.user?.id ?? "";
  const [entries, setEntries] = useState<CollectionEntry[] | null>(null);
  const [message, setMessage] = useState("");
  const [filters, setFilters] = useState<GalleryFilters>(idleFilters);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [scope, setScope] = useState(userId);
  const toolsRef = useRef<HTMLDivElement>(null);
  const saveTail = useRef<Record<string, Promise<void>>>({});
  const saveGen = useRef<Record<string, number>>({});
  if (scope !== userId) {
    setScope(userId);
    setEntries(null);
    setMessage("");
    setFilters(idleFilters);
    setFiltersOpen(false);
    setCollapsed(false);
    setOpenId(null);
    setPinnedId(null);
  }

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        setCollapsed((current) => {
          if (!current && y > 56) return true;
          if (current && y < 8) return false;
          return current;
        });
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadCollection().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setMessage(result.message);
        setEntries([]);
        return;
      }
      setEntries(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  function closeOverlay() {
    setPinnedId(null);
    setOpenId(null);
  }

  function pin(id: string) {
    setPinnedId(id);
    setOpenId(id);
  }

  const owned = useMemo(() => (entries ?? []).filter((entry) => entry.count > 0), [entries]);
  const visible = useMemo(() => {
    return owned
      .map((entry) => ({ entry, card: getCard(entry.id) }))
      .filter(({ card }) => {
        if (card) return cardMatchesFilters(card, filters);
        return filters.name.trim() === "" && filters.setId === "all" && filters.rarity === "all" && filters.colors.length === 0 && filters.might === "all";
      })
      .sort((left, right) => {
        const leftName = left.card?.name ?? left.entry.id;
        const rightName = right.card?.name ?? right.entry.id;
        return leftName.localeCompare(rightName) || left.entry.id.localeCompare(right.entry.id);
      });
  }, [owned, filters]);

  const facets = useMemo(() => {
    const setIds = new Set<string>();
    const rarities = new Set<string>();
    const colors = new Set<string>();
    const mights = new Set<string>();
    for (const entry of owned) {
      const card = getCard(entry.id);
      if (!card) continue;
      setIds.add(card.set.id);
      rarities.add(card.rarity);
      for (const color of card.domains) colors.add(color);
      if (card.might) mights.add(card.might);
    }
    return {
      sets: sets.filter((set) => setIds.has(set.id)),
      rarities: orderedPresent(RARITY_ORDER, rarities),
      colors: orderedPresent(COLOR_ORDER, colors),
      mights: [...mights].sort(byMight),
    };
  }, [owned]);

  // The open card was filtered out or removed.
  if (openId && !visible.some(({ entry }) => entry.id === openId)) closeOverlay();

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

  useEffect(() => {
    if (!pinnedId) return;
    const id = pinnedId;
    function onPointerDown(event: PointerEvent) {
      const tile = document.querySelector(`[data-gallery="${CSS.escape(id)}"]`);
      if (tile && event.target instanceof Node && tile.contains(event.target)) return;
      setPinnedId(null);
      setOpenId(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [pinnedId]);

  function changeCount(entry: CollectionEntry, next: number) {
    const gen = (saveGen.current[entry.id] ?? 0) + 1;
    saveGen.current[entry.id] = gen;
    setMessage("");
    setEntries((current) => {
      const rows = current ?? [];
      if (next <= 0) return rows.filter((item) => item.id !== entry.id);
      return rows.map((item) => (item.id === entry.id ? { ...item, count: next } : item));
    });
    if (next <= 0) closeOverlay();
    const previous = saveTail.current[entry.id] ?? Promise.resolve();
    const job = previous.catch(() => undefined).then(async () => {
      const result = await saveCollectionEntry(entry.id, next, entry.storageNote);
      if (saveGen.current[entry.id] !== gen) return;
      if (!result.ok) {
        setMessage(result.message);
        const fresh = await loadCollection();
        if (saveGen.current[entry.id] !== gen) return;
        if (fresh.ok) setEntries(fresh.data);
        return;
      }
      setEntries((current) => {
        const rows = (current ?? []).filter((item) => item.id !== entry.id);
        if (result.data && result.data.count > 0) rows.push(result.data);
        return rows;
      });
    });
    saveTail.current[entry.id] = job;
  }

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
    (filters.colors.length > 0 ? 1 : 0) +
    (filters.might !== "all" ? 1 : 0);
  const copies = owned.reduce((sum, entry) => sum + entry.count, 0);
  const lede = entries
    ? `${owned.length} ${owned.length === 1 ? "card" : "cards"} · ${copies} ${copies === 1 ? "copy" : "copies"}`
    : "Opening your collection…";

  return (
    <>
      <PageHeader
        eyebrow="Riftbound"
        title="Collection"
        lede={lede}
        pinned
        collapsed={collapsed}
        actions={
          <div className="page-head-actions" ref={toolsRef}>
            <button
              type="button"
              className="button"
              aria-label="Filters"
              title="Filters"
              aria-expanded={filtersOpen}
              aria-controls="collection-filters"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <FilterIcon />
              {activeFilters > 0 ? <span className="head-dot" /> : null}
            </button>
            <Link className="button" href="/catalog" aria-label="Catalog" title="Catalog">
              <GridIcon />
            </Link>
            <Link className="button" href="/add" aria-label="Add a card" title="Add a card">
              <PlusIcon />
            </Link>
            {filtersOpen ? (
              <div className="filter-menu" id="collection-filters">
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
                  {facets.sets.map((set) => (
                    <FilterChip
                      key={set.id}
                      pressed={filters.setId === set.id}
                      onClick={() => setFilters((current) => ({ ...current, setId: set.id }))}
                    >
                      {set.name}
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
                    <button type="button" className="button full" onClick={() => setFilters(idleFilters)}>
                      Clear filters
                    </button>
                  </p>
              ) : null}
            </div>
          ) : null}
          </div>
        }
      />
      <div className="panel">
        {message ? (
          <p className="error">
            {message}{" "}
            {message === "You need to sign in." ? <Link href="/login">Sign in</Link> : null}
          </p>
        ) : null}
        {entries && owned.length === 0 ? (
          <p className="status">
            Nothing filed yet. <Link href="/scan">Scan a card</Link>, <Link href="/add">add one by name</Link>, or <Link href="/catalog">browse the catalog</Link>.
          </p>
        ) : null}
        {owned.length > 0 ? (
          <>
            {visible.length === 0 ? <p className="status">No owned cards match these filters.</p> : null}
            <ul className="gallery">
              {visible.map(({ entry, card }) => {
                const name = card?.name ?? "Unknown card";
                const open = openId === entry.id;
                return (
                  <li
                    key={entry.id}
                    className={open ? "gallery-tile open" : "gallery-tile"}
                    data-gallery={entry.id}
                    onMouseEnter={() => {
                      if (pinnedId) return;
                      setOpenId(entry.id);
                    }}
                    onMouseLeave={() => {
                      if (pinnedId === entry.id) return;
                      setOpenId((current) => (current === entry.id ? null : current));
                    }}
                  >
                    <button
                      type="button"
                      className="gallery-hit"
                      aria-label={`${name}, ${entry.count} owned. Change quantity.`}
                      onClick={() => pin(entry.id)}
                    >
                      <CardImage
                        src={card?.image ?? ""}
                        alt=""
                        sizes="46vw"
                        landscape={card?.orientation === "landscape"}
                      />
                      <span className="qty-badge">{entry.count}</span>
                    </button>
                    {open ? (
                      <div className="qty-pop" role="dialog" aria-label={`Copies of ${name}`}>
                        <div className="qty-pop-head">
                          <p>{name}</p>
                          <button type="button" className="sheet-close" onClick={closeOverlay} aria-label="Close">
                            ×
                          </button>
                        </div>
                        <CountStepper
                          label={`Copies of ${name}`}
                          value={entry.count}
                          min={0}
                          max={MAX_COUNT}
                          onChange={(next) => void changeCount(entry, next)}
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>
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

function FilterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4.5 5.5h15l-5.4 6.4v6.2l-4.2 1.6v-7.8L4.5 5.5Z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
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
