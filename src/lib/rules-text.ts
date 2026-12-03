const GLYPHS: Record<string, string> = {
  might: "[Might]",
  exhaust: "[Exhaust]",
  rune_rainbow: "[Any]",
  rune_fury: "[Fury]",
  rune_body: "[Body]",
  rune_order: "[Order]",
  rune_mind: "[Mind]",
  rune_calm: "[Calm]",
  rune_chaos: "[Chaos]",
};

function glyph(token: string): string {
  const energy = /^energy_(\d+)$/.exec(token);
  if (energy) return `[${energy[1]} Energy]`;
  return GLYPHS[token] ?? `[${token}]`;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#0?39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCodePoint(Number(digits)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)));
}

export function htmlToRulesText(html: string): string {
  const text = decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  ).replace(/:rb_([a-z0-9_]+):/g, (_, token: string) => glyph(token));
  return text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function rulesFromBodies(bodies: Array<string | undefined>): string {
  const parts: string[] = [];
  for (const body of bodies) {
    if (!body) continue;
    const text = htmlToRulesText(body);
    if (text && !parts.includes(text)) parts.push(text);
  }
  return parts.join("\n\n");
}
