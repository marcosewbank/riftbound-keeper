"use client";

import Link from "next/link";
import { getImageProps } from "next/image";
import { useEffect, useState } from "react";
import { CardImage } from "@/components/CardImage";
import { PageHeader } from "@/components/PageHeader";
import { cards } from "@/lib/catalog";
import { compareDeck, neededCards, neededText, type DeckCard, type StoredDeck } from "@/lib/deck";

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

function label(cardId: string): string {
  const card = byId.get(cardId);
  if (!card) return cardId;
  return card.subtitle ? `${card.name}, ${card.subtitle}` : card.name;
}

export function NeededScreen({ deck, collection }: { deck: StoredDeck; collection: { id: string; count: number }[] }) {
  // Edits here only change what gets exported. The deck and collection stay as they are.
  const [rows, setRows] = useState<DeckCard[]>(() => neededCards(compareDeck(deck.sections, collection, catalogRefs)));
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const text = neededText(rows, catalogRefs);
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  useEffect(() => {
    if (image) return () => URL.revokeObjectURL(image.url);
  }, [image]);

  function setCount(cardId: string, count: number) {
    setImage(null);
    setRows((current) =>
      current.flatMap((row) => {
        if (row.cardId !== cardId) return [row];
        return count < 1 ? [] : [{ cardId, count: Math.min(99, count) }];
      }),
    );
  }

  async function createImage() {
    setBusy(true);
    setMessage("");
    try {
      const blob = await drawList(deck.name, rows);
      const file = new File([blob], "cards-needed.png", { type: "image/png" });
      setImage({ file, url: URL.createObjectURL(file) });
    } catch {
      setMessage("The image could not be made.");
    }
    setBusy(false);
  }

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
    } catch {
      // Closing the share sheet also lands here.
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied.");
    } catch {
      setMessage("Select the text and copy it.");
    }
  }

  return (
    <>
      <PageHeader eyebrow={deck.name} title="Cards needed" lede={`${total} cards to find`} />
      <div className="panel stack">
        <Link className="button" href={`/decks/${deck.id}`}>
          Back to deck
        </Link>
        {rows.length === 0 ? <p className="muted">Nothing to export.</p> : null}
        <ul className="deck-rows">
          {rows.map((row) => {
            const card = byId.get(row.cardId);
            return (
              <li key={row.cardId} className="deck-row">
                <span className="needed-art">
                  <CardImage src={card?.image ?? ""} alt="" sizes="48px" landscape={card?.orientation === "landscape"} />
                </span>
                <span className="deck-name">{label(row.cardId)}</span>
                <span className="deck-count">
                  <button type="button" onClick={() => setCount(row.cardId, row.count - 1)} aria-label={`Remove one ${label(row.cardId)}`}>
                    −
                  </button>
                  <span>{row.count}</span>
                  <button type="button" onClick={() => setCount(row.cardId, row.count + 1)} aria-label={`Add one ${label(row.cardId)}`}>
                    +
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
        {rows.length > 0 ? (
          <>
            <label>
              Text list
              <textarea className="note" value={text} readOnly rows={Math.min(12, rows.length + 1)} />
            </label>
            <div className="deck-actions">
              <button type="button" className="button" onClick={() => void copyText()}>
                Copy text
              </button>
              <button type="button" className="button primary" onClick={() => void createImage()} disabled={busy}>
                {busy ? "Making image…" : "Create image"}
              </button>
            </div>
          </>
        ) : null}
        {message ? <p className="muted" role="status">{message}</p> : null}
        {image ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimize */}
            <img className="needed-preview" src={image.url} alt="Cards needed" />
            <div className="deck-actions">
              {navigator.canShare?.({ files: [image.file] }) ? (
                <button type="button" className="button primary" onClick={() => void share(image.file)}>
                  Share image
                </button>
              ) : null}
              <a className="button" href={image.url} download={image.file.name}>
                Download image
              </a>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}

// Card art goes through /_next/image so it is same-origin and the canvas can be exported.
function loadArt(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const art = new window.Image();
    art.onload = () => resolve(art);
    art.onerror = () => resolve(null);
    art.src = getImageProps({ src, alt: "", width: 192, height: 268 }).props.src;
  });
}

async function drawList(title: string, rows: DeckCard[]): Promise<Blob> {
  const arts = await Promise.all(rows.map((row) => loadArt(byId.get(row.cardId)?.image ?? "")));
  const columns = Math.min(rows.length, rows.length > 24 ? 6 : 4);
  const [width, height, gap, caption, header] = [300, 419, 20, 44, 90];
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(2, columns) * (width + gap) + gap;
  canvas.height = header + Math.ceil(rows.length / columns) * (height + caption + gap) + gap;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas.");
  context.fillStyle = "#241910";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textBaseline = "middle";
  context.fillStyle = "#ffffff";
  context.font = "bold 36px sans-serif";
  context.fillText(`Looking for: ${title}`, gap, header / 2, canvas.width - gap * 2);

  rows.forEach((row, index) => {
    const x = gap + (index % columns) * (width + gap);
    const y = header + Math.floor(index / columns) * (height + caption + gap);
    const art = arts[index];
    if (art) {
      // Contain, so landscape battlefields are not cut off.
      const scale = Math.min(width / art.naturalWidth, height / art.naturalHeight);
      const [w, h] = [art.naturalWidth * scale, art.naturalHeight * scale];
      context.drawImage(art, x + (width - w) / 2, y + (height - h) / 2, w, h);
    } else {
      context.strokeStyle = "#ffffff";
      context.strokeRect(x, y, width, height);
    }
    context.fillStyle = "#000000";
    context.fillRect(x + width - 76, y + height - 60, 76, 60);
    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.font = "bold 34px sans-serif";
    context.fillText(`×${row.count}`, x + width - 38, y + height - 30);
    context.font = "22px sans-serif";
    context.fillText(label(row.cardId), x + width / 2, y + height + caption / 2, width);
    context.textAlign = "left";
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image."))), "image/png");
  });
}
