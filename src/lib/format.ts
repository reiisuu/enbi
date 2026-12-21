const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const compactPeso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  notation: "compact",
  maximumFractionDigits: 1,
});
const count = new Intl.NumberFormat("en-PH");
const compactCount = new Intl.NumberFormat("en-PH", { notation: "compact", maximumFractionDigits: 2 });

export function formatPeso(centavos: number): string {
  return peso.format(centavos / 100);
}

export function formatCompactPeso(centavos: number): string {
  return compactPeso.format(centavos / 100);
}

export function formatSignedPeso(centavos: number): string {
  const rounded = Math.round(centavos);
  const amount = rounded === 0 ? 0 : rounded;
  return `${amount >= 0 ? "+" : "−"}${formatPeso(Math.abs(amount))}`;
}

export function formatSignedPct(pct: number): string {
  return `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(2)}%`;
}

export function formatCount(value: number): string {
  return count.format(value);
}

export function formatCompactCount(value: number): string {
  return compactCount.format(value);
}

/** Fund micro-units as units with up to 4 decimals. */
export function formatUnits(microUnits: number): string {
  return (microUnits / 1_000_000).toLocaleString("en-PH", { maximumFractionDigits: 4 });
}

/** Parses a peso amount typed by the user ("1,250.50") into centavos, or `null` when it is not a number. */
export function parsePesoInput(text: string): number | null {
  const cleaned = text.replace(/[₱,\s]/g, "");
  if (cleaned === "" || !/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}
