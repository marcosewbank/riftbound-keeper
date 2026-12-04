"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { loadCollection } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { PageHeader } from "@/components/PageHeader";
import { getCard } from "@/lib/catalog";
import { domainPaint } from "@/lib/domains";
import type { CollectionEntry } from "@/lib/types";

export function CollectionHome() {
  const { data } = useSession();
  const userId = data?.user?.id ?? "";
  const [entries, setEntries] = useState<CollectionEntry[] | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState(userId);
  if (scope !== userId) {
    setScope(userId);
    setQuery("");
    setEntries(null);
    setMessage("");
  }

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

  const needle = query.trim().toLowerCase();
  const visible = useMemo(() => {
    const rows = entries ?? [];
    return rows
      .map((entry) => ({ entry, card: getCard(entry.id) }))
      .filter(({ entry, card }) => {
        if (!needle) return true;
        const name = `${card?.name ?? ""} ${card?.subtitle ?? ""}`.toLowerCase();
        return name.includes(needle) || entry.storageNote.toLowerCase().includes(needle);
      })
      .sort((left, right) => {
        const leftName = left.card?.name ?? left.entry.id;
        const rightName = right.card?.name ?? right.entry.id;
        return leftName.localeCompare(rightName) || left.entry.id.localeCompare(right.entry.id);
      });
  }, [entries, needle]);

  const copies = (entries ?? []).reduce((sum, entry) => sum + entry.count, 0);
  const lede = entries
    ? `${entries.length} ${entries.length === 1 ? "card" : "cards"} · ${copies} ${copies === 1 ? "copy" : "copies"}`
    : "Opening your collection…";

  return (
    <>
      <PageHeader eyebrow="Riftbound" title="Collection" lede={lede} />
      <div className="panel">
        <p>
          <Link className="button" href="/add">Add a card</Link>
        </p>
        <input
          className="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or storage note"
          aria-label="Search by name or storage note"
        />
        {message ? (
          <p className="error">
            {message}{" "}
            {message === "You need to sign in." ? <Link href="/login">Sign in</Link> : null}
          </p>
        ) : null}
        {entries && visible.length === 0 ? (
          <p className="status">
            Nothing filed yet. <Link href="/scan">Scan a card</Link> or <Link href="/add">search the catalog</Link>.
          </p>
        ) : null}
        <ul className="list">
          {visible.map(({ entry, card }) => (
            <li key={entry.id}>
              <Link
                className="row"
                href={`/card/${entry.id}`}
                style={{ borderLeftColor: domainPaint((card?.domains ?? []).slice(0, 1)) }}
              >
                <span>
                  <CardImage src={card?.image ?? ""} alt="" sizes="72px" landscape={card?.orientation === "landscape"} />
                </span>
                <span>
                  <h2>{card?.name ?? "Unknown card"}</h2>
                  <p className="muted">{card ? [card.subtitle, card.cardCode].filter(Boolean).join(" · ") : entry.id}</p>
                  {entry.storageNote ? <p>{entry.storageNote}</p> : null}
                </span>
                <span className="count-pill">{entry.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
