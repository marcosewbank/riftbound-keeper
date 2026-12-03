import { rulesFromBodies } from "../src/lib/rules-text";
import type { Card, CardOrientation, CatalogSet } from "../src/lib/types";

type Labelled = { label?: unknown; id?: unknown; name?: unknown };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function labels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text((item as Labelled | undefined)?.label)).filter(Boolean);
}

function stat(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const label = text((value as { value?: { label?: unknown } }).value?.label);
  return label || null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

export function normalizeCard(value: unknown): Card | null {
  const card = asRecord(value);
  if (!card) return null;
  const id = text(card.id);
  const name = text(card.name);
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id) || !name) return null;
  const setValue = asRecord(asRecord(card.set)?.value);
  const superTypes = labels(asRecord(card.cardType)?.superType);
  const types = labels(asRecord(card.cardType)?.type);
  const type = [...superTypes, ...types].join(" ") || "Card";
  const collector = card.collectorNumber;
  const collectorNumber = typeof collector === "number" && Number.isFinite(collector) ? collector : 0;
  const orientation: CardOrientation = card.orientation === "landscape" ? "landscape" : "portrait";
  const image = text(asRecord(card.cardImage)?.url);
  return {
    id,
    name,
    subtitle: text(card.subtitle) || null,
    set: {
      id: text(setValue?.id) || "unknown",
      name: text(setValue?.label) || "Unknown set",
    },
    collectorNumber,
    cardCode: text(card.publicCode) || id,
    type,
    domains: labels(asRecord(card.domain)?.values),
    energy: stat(card.energy),
    might: stat(card.might),
    power: stat(card.power),
    rarity: text(asRecord(asRecord(card.rarity)?.value)?.label) || "Unknown",
    rulesText: rulesFromBodies([
      text(asRecord(asRecord(card.text)?.richText)?.body),
      text(asRecord(asRecord(card.effect)?.richText)?.body),
    ]),
    artist: labels(asRecord(card.illustrator)?.values).join(", "),
    image,
    orientation,
    hash: null,
  };
}

export function normalizeSets(value: unknown): CatalogSet[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const set = asRecord(item);
    if (!set) return [];
    const id = text(set.id);
    const name = text(set.name);
    if (!id || !name) return [];
    const max = set.collectorNumberMax;
    return [
      {
        id,
        name,
        collectorNumberMax: typeof max === "number" && Number.isFinite(max) ? max : null,
      },
    ];
  });
}
