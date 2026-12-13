export const SAVINGS_TIER_IDS = ["traditional", "hysa"] as const;
export type SavingsTier = (typeof SAVINGS_TIER_IDS)[number];

export interface SavingsTierInfo {
  id: SavingsTier;
  label: string;
  shortLabel: string;
  /** Yearly interest rate before tax, in basis points (25 = 0.25%). Integer so interest math stays exact. */
  rateBps: number;
  description: string;
}

export const SAVINGS_TIERS: Record<SavingsTier, SavingsTierInfo> = {
  traditional: {
    id: "traditional",
    label: "Traditional Bank",
    shortLabel: "Bank",
    rateBps: 25,
    description: "A regular savings account at a big bank. Safe and easy, but the interest barely moves.",
  },
  hysa: {
    id: "hysa",
    label: "High-Yield Savings (HYSA)",
    shortLabel: "HYSA",
    rateBps: 400,
    description: "A digital bank savings account. Just as liquid, with a much higher base rate.",
  },
};

export const DEFAULT_SAVINGS_TIER: SavingsTier = "hysa";

/** Final withholding tax on bank deposit interest, in basis points (2,000 = 20%). */
export const FINAL_TAX_BPS = 2_000;

export const SAVINGS_SOURCES = {
  rates: {
    label: "BSP Weekly Key Interest Rates (peso savings deposit range)",
    url: "https://www.bsp.gov.ph/statistics/Financial%20System%20Accounts/winterestrates_data.aspx",
  },
  tax: {
    label: "PwC Philippines: 20% final tax on bank deposit interest",
    url: "https://www.pwc.com/ph/en/news/2025/income-tax-on-interest-income-earned-from-bank-deposits.html",
  },
} as const;

export function isSavingsTier(value: unknown): value is SavingsTier {
  return typeof value === "string" && (SAVINGS_TIER_IDS as readonly string[]).includes(value);
}

export function formatRate(bps: number): string {
  if (!Number.isFinite(bps)) return "0% p.a.";
  const pct = bps / 100;
  if (Number.isInteger(bps) && bps % 100 === 0) return `${pct.toFixed(1)}% p.a.`;
  if (Number.isInteger(bps)) return `${pct.toFixed(2)}% p.a.`;
  return `${pct.toFixed(4).replace(/\.?0+$/, "")}% p.a.`;
}
