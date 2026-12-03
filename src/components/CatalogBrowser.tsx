"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { addCollectionCopies, loadCollection } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { PageHeader } from "@/components/PageHeader";
import { cards, sets } from "@/lib/catalog";

const PAGE_SIZE = 40;

export function CatalogBrowser() {
  const { data, status } = useSession();
  const userId = data?.user?.id ?? "";
  const [query, setQuery] = useState("");
  const [setId, setSetId] = useState("all");
  const [shown, setShown] = useState(PAGE_SIZE);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [message, setMessage] = useState("");
  const [scope, setScope] = useState(userId);
  if (scope !== userId) {
    setScope(userId);
    setCounts({});
    setMessage("");
  }

  useEffect(() => {
    if (status !== "authenticated" || !userId) return;
    let cancelled = false;
    loadCollection().then((result) => {
      if (cancelled || !result.ok) return;
      setCounts(Object.fromEntries(result.data.map((entry) => [entry.id, entry.count])));
    });
    return () => {
      cancelled = true;
    };
  }, [status, userId]);

  const needle = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      cards.filter((card) => {
        if (setId !== "all" && card.set.id !== setId) return false;
        if (!needle) return true;
        return `${card.name} ${card.subtitle ?? ""} ${card.cardCode}`.toLowerCase().includes(needle);
      }),
    [needle, setId],
  );

  function showAll() {
    setShown(PAGE_SIZE);
  }

  async function addOne(id: string) {
    setMessage("");
    const result = await addCollectionCopies(id, 1);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setCounts((current) => ({ ...current, [id]: result.data.count }));
  }

  return (
    <>
      <PageHeader eyebrow="Official gallery" title="Catalog" lede={`${cards.length} printings, saved in this app`} />
      <div className="panel">
        <input
          className="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            showAll();
          }}
          placeholder="Search name or card code"
          aria-label="Search the catalog"
        />
        <div className="chips" role="toolbar" aria-label="Sets">
          <button type="button" className="chip" aria-pressed={setId === "all"} onClick={() => { setSetId("all"); showAll(); }}>
            All
          </button>
          {sets.map((set) => (
            <button
              key={set.id}
              type="button"
              className="chip"
              aria-pressed={setId === set.id}
              onClick={() => { setSetId(set.id); showAll(); }}
            >
              {set.name}
            </button>
          ))}
        </div>
        {message ? <p className="error">{message}</p> : null}
        <ul className="grid">
          {filtered.slice(0, shown).map((card) => {
            const count = counts[card.id] ?? 0;
            return (
              <li key={card.id} className="tile">
                <Link href={`/card/${card.id}`}>
                  <CardImage src={card.image} alt="" sizes="46vw" landscape={card.orientation === "landscape"} />
                  <h2>{card.name}</h2>
                  <p className="muted">{[card.subtitle, card.cardCode].filter(Boolean).join(" · ")}</p>
                </Link>
                {status === "authenticated" ? (
                  <button type="button" className="add-dot" aria-label={`Add one ${card.name}`} onClick={() => addOne(card.id)}>
                    {count > 0 ? count : "+"}
                  </button>
                ) : (
                  <Link className="add-dot" href={`/login?next=/card/${card.id}`} aria-label={`Sign in to add ${card.name}`}>
                    +
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {shown < filtered.length ? (
          <p>
            <button type="button" className="button full" onClick={() => setShown((value) => value + PAGE_SIZE)}>
              Show more
            </button>
          </p>
        ) : null}
        {filtered.length === 0 ? <p className="status">No cards match that search.</p> : null}
      </div>
    </>
  );
}
