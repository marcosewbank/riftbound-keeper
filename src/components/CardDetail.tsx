"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadEntry, saveCollectionEntry } from "@/app/actions/collection";
import { CardImage } from "@/components/CardImage";
import { CountStepper } from "@/components/CountStepper";
import { PageHeader } from "@/components/PageHeader";
import { MAX_NOTE_LENGTH } from "@/lib/backup";
import { getCard } from "@/lib/catalog";

export function CardDetail() {
  const params = useParams<{ id: string }>();
  const { data } = useSession();
  const userId = data?.user?.id ?? "";
  const id = typeof params.id === "string" ? params.id : "";
  const card = id ? getCard(id) : undefined;
  const [record, setRecord] = useState<{ id: string; signedIn: boolean; count: number; note: string } | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [scope, setScope] = useState(userId);
  if (scope !== userId) {
    setScope(userId);
    setRecord(null);
    setMessage("");
    setError("");
  }

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    loadEntry(id).then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setError(result.message);
        setRecord({ id, signedIn: false, count: 0, note: "" });
        return;
      }
      setError("");
      setRecord({
        id,
        signedIn: result.data.signedIn,
        count: result.data.entry?.count ?? 0,
        note: result.data.entry?.storageNote ?? "",
      });
    });
    return () => {
      cancelled = true;
    };
  }, [id, userId]);

  const ready = record?.id === id;
  const signedIn = record?.signedIn ?? false;
  const count = record?.count ?? 0;
  const note = record?.note ?? "";

  async function persist(nextCount: number, nextNote: string) {
    setError("");
    setMessage("");
    const result = await saveCollectionEntry(id, nextCount, nextNote);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRecord({
      id,
      signedIn: true,
      count: result.data?.count ?? 0,
      note: result.data?.storageNote ?? "",
    });
    setMessage("Saved");
  }

  const title = card?.name ?? "Unknown card";
  const fields: Array<[string, string]> = card
    ? [
        ["Subtitle", card.subtitle ?? "—"],
        ["Set", card.set.name],
        ["Collector number", String(card.collectorNumber)],
        ["Card code", card.cardCode],
        ["Type", card.type],
        ["Domains", card.domains.join(", ") || "—"],
        ["Energy", card.energy ?? "—"],
        ["Might", card.might ?? "—"],
        ["Power", card.power ?? "—"],
        ["Rarity", card.rarity],
        ["Artist", card.artist || "—"],
      ]
    : [["Card id", id]];

  return (
    <>
      <PageHeader eyebrow={card?.cardCode ?? "Catalog"} title={title} lede={card?.subtitle ?? undefined} />
      <div className="hero">
        <CardImage
          src={card?.image ?? ""}
          alt={card ? `${card.name} card` : ""}
          sizes="(max-width: 480px) 92vw, 440px"
          preload
          landscape={card?.orientation === "landscape"}
        />
      </div>
      <div className="panel stack">
        {!card ? <p>This id is not in the bundled catalog. You can still keep a count and a note for it.</p> : null}
        <dl className="fields">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {card ? (
            <div>
              <dt>Rules text</dt>
              <dd className="rules">{card.rulesText || "—"}</dd>
            </div>
          ) : null}
        </dl>
        {userId || signedIn ? (
          <>
            <CountStepper
              label="Copies owned"
              value={count}
              disabled={!ready}
              onChange={(next) => {
                setRecord((current) => (current ? { ...current, count: next } : current));
                void persist(next, note);
              }}
            />
            <label>
              Storage note
              <textarea
                className="note"
                maxLength={MAX_NOTE_LENGTH}
                value={note}
                disabled={!ready}
                placeholder="Binder 2, page 4"
                onChange={(event) => {
                  const next = event.target.value;
                  setRecord((current) => (current ? { ...current, note: next } : current));
                }}
                onBlur={() => {
                  if (ready) void persist(count, note);
                }}
              />
            </label>
          </>
        ) : (
          <Link className="button primary" href={`/login?next=/card/${id}`}>
            Sign in to add this card
          </Link>
        )}
        {message ? <p className="ok">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}
      </div>
    </>
  );
}
