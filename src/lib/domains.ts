const DOMAIN_COLORS: Record<string, string> = {
  Fury: "#c4482d",
  Calm: "#2f7a6a",
  Mind: "#3a6ea5",
  Body: "#c47a2c",
  Order: "#c6a15a",
  Chaos: "#6b4c9a",
};

export function domainPaint(domains: readonly string[]): string {
  const colors = domains.map((domain) => DOMAIN_COLORS[domain] ?? "#8a8175");
  if (colors.length === 0) return "#8a8175";
  if (colors.length === 1) return colors[0];
  return `linear-gradient(180deg, ${colors[0]}, ${colors[1]})`;
}
