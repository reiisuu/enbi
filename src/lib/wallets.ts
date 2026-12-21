import { SAVINGS_TIERS, type SavingsTier } from "../data/savings.ts";
import type { Wallet } from "./simulate.ts";

export type WalletTone = "invested" | "brokerage" | "savings" | "bank";

interface WalletChrome {
  accent: string;
  ink: string;
  soft: string;
  chart: string;
}

export interface WalletCopy extends WalletChrome {
  label: string;
  short: string;
}

export const WALLET_META = {
  invested: {
    label: "Invested Portfolio",
    short: "Invested",
    accent: "var(--wallet-invested)",
    ink: "var(--wallet-invested-ink)",
    soft: "var(--wallet-invested-soft)",
    chart: "var(--chart-invested)",
  },
  brokerage: {
    label: "Brokerage Buying Power",
    short: "Brokerage",
    accent: "var(--wallet-brokerage)",
    ink: "var(--wallet-brokerage-ink)",
    soft: "var(--wallet-brokerage-soft)",
    chart: "var(--chart-cash)",
  },
  savings: {
    accent: "var(--wallet-savings)",
    ink: "var(--wallet-savings-ink)",
    soft: "var(--wallet-savings-soft)",
    chart: "var(--chart-savings)",
  },
  bank: {
    label: "Bank Account",
    short: "Bank Account",
    accent: "var(--wallet-bank)",
    ink: "var(--wallet-bank-ink)",
    soft: "var(--wallet-bank-soft)",
    chart: "var(--chart-bank)",
  },
} as const satisfies {
  invested: WalletCopy;
  brokerage: WalletCopy;
  savings: WalletChrome;
  bank: WalletCopy;
};

export const WALLET_FROM_KIND: Record<Wallet, WalletTone> = {
  bank: "bank",
  savings: "savings",
  investing: "brokerage",
};

function savingsTierInfo(tier: SavingsTier | null | undefined) {
  return (tier ? SAVINGS_TIERS[tier] : undefined) ?? SAVINGS_TIERS.hysa;
}

export function walletCopy(tone: WalletTone, savingsTier?: SavingsTier | null): WalletCopy {
  if (tone !== "savings") return WALLET_META[tone];
  const info = savingsTierInfo(savingsTier);
  return {
    ...WALLET_META.savings,
    label: info.label,
    short: info.id === "traditional" ? info.label : info.shortLabel,
  };
}

export function walletLabel(wallet: Wallet, savingsTier?: SavingsTier | null): string {
  return walletCopy(WALLET_FROM_KIND[wallet], savingsTier).label;
}

export function walletShort(wallet: Wallet, savingsTier?: SavingsTier | null): string {
  return walletCopy(WALLET_FROM_KIND[wallet], savingsTier).short;
}
