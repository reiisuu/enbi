import { dateForDay, formatShortDate } from "../lib/calendar.ts";
import { formatPeso } from "../lib/format.ts";
import { FUNDS, isFundId, type FundId } from "./funds.ts";
import { isTicker, type Ticker } from "./stocks.ts";

/** 10% final withholding tax on PH resident individual cash dividends (stocks & REITs). */
export const DIVIDEND_TAX_BPS = 1_000;

/** Instruments that pay simulated cash dividends into Brokerage Buying Power. */
export type DividendId = Ticker | "dividend-builder";

export interface DividendPolicy {
  id: DividendId;
  /** Cash dividend per share (stocks/REITs) or per whole fund unit, in centavos. */
  dividendPerShareCentavos: number;
  /** First Ex-Dividend day index from START_DATE (day 0). */
  firstExDay: number;
  /** Days after Ex-Dividend Date until net cash hits brokerage. */
  payoutLagDays: number;
  /** Repeat interval in days (≈ quarterly). */
  periodDays: number;
}

/**
 * Deterministic schedules for dividend-paying REITs, blue chips, and Dividend Builder.
 * Holders must own the position on a day strictly before `exDay` to qualify.
 */
export const DIVIDEND_POLICIES: readonly DividendPolicy[] = [
  { id: "ANIT", dividendPerShareCentavos: 120, firstExDay: 14, payoutLagDays: 4, periodDays: 91 },
  { id: "TALA", dividendPerShareCentavos: 95, firstExDay: 28, payoutLagDays: 5, periodDays: 91 },
  { id: "BAYN", dividendPerShareCentavos: 40, firstExDay: 45, payoutLagDays: 7, periodDays: 91 },
  { id: "ISLA", dividendPerShareCentavos: 500, firstExDay: 60, payoutLagDays: 7, periodDays: 182 },
  { id: "dividend-builder", dividendPerShareCentavos: 35, firstExDay: 21, payoutLagDays: 3, periodDays: 91 },
];

const BY_ID = new Map(DIVIDEND_POLICIES.map((policy) => [policy.id, policy]));

export function isDividendId(value: unknown): value is DividendId {
  return typeof value === "string" && BY_ID.has(value as DividendId);
}

export function dividendPolicy(id: string): DividendPolicy | null {
  return BY_ID.get(id as DividendId) ?? null;
}

export function dividendLabel(id: DividendId): string {
  return isFundId(id) ? FUNDS[id].name : id;
}

export interface DividendOccurrence {
  policy: DividendPolicy;
  exDay: number;
  payoutDay: number;
}

/** Every scheduled occurrence with payoutDay in [fromPayoutDay, toPayoutDay] inclusive. */
export function dividendPayoutsBetween(fromPayoutDay: number, toPayoutDay: number): DividendOccurrence[] {
  if (toPayoutDay < fromPayoutDay) return [];
  const found: DividendOccurrence[] = [];
  for (const policy of DIVIDEND_POLICIES) {
    let exDay = policy.firstExDay;
    while (exDay + policy.payoutLagDays <= toPayoutDay) {
      const payoutDay = exDay + policy.payoutLagDays;
      if (payoutDay >= fromPayoutDay) found.push({ policy, exDay, payoutDay });
      exDay += policy.periodDays;
    }
  }
  return found.sort((a, b) => a.payoutDay - b.payoutDay || a.exDay - b.exDay);
}

/** Earliest scheduled cash-dividend payout day with `payoutDay >= fromDay`. */
export function nextDividendPayoutDay(fromDay: number): number | null {
  const scanTo = fromDay + 400;
  const found = dividendPayoutsBetween(fromDay, scanTo);
  return found[0]?.payoutDay ?? null;
}

/** Next occurrence with payoutDay >= fromDay (or exDay still upcoming). */
export function nextDividend(id: string, fromDay: number): DividendOccurrence | null {
  const policy = dividendPolicy(id);
  if (!policy) return null;
  let exDay = policy.firstExDay;
  while (exDay + policy.payoutLagDays < fromDay) exDay += policy.periodDays;
  return { policy, exDay, payoutDay: exDay + policy.payoutLagDays };
}

export function withholdDividendTax(grossCentavos: number): { gross: number; tax: number; net: number } {
  const gross = Math.max(0, Math.floor(grossCentavos));
  const tax = Math.floor((gross * DIVIDEND_TAX_BPS) / 10_000);
  return { gross, tax, net: gross - tax };
}

/** Gross cash for stock/REIT shares or fund micro-units. */
export function dividendGross(id: DividendId, quantity: number, perShare: number): number {
  if (quantity <= 0 || perShare <= 0) return 0;
  if (isFundId(id)) {
    return Number((BigInt(quantity) * BigInt(perShare)) / 1_000_000n);
  }
  return quantity * perShare;
}

export interface DividendNotice {
  id: string;
  dayIndex: number;
  headline: string;
  instrument: DividendId;
}

/** Headlines for NewsStrip: notice a few days before each Ex-Dividend Date. */
export function dividendNoticesBetween(fromDay: number, toDay: number): DividendNotice[] {
  const notices: DividendNotice[] = [];
  const lead = 5;
  const scanFrom = Math.max(0, fromDay);
  const scanTo = Math.max(scanFrom, toDay + lead + 30);
  for (const { policy, exDay, payoutDay } of dividendPayoutsBetween(0, scanTo + 20)) {
    const noticeDay = Math.max(0, exDay - lead);
    if (noticeDay < fromDay || noticeDay > toDay) continue;
    const perShare = formatPeso(policy.dividendPerShareCentavos);
    const label = isTicker(policy.id) ? policy.id : FUNDS[policy.id as FundId].name;
    notices.push({
      id: `div-${policy.id}-${exDay}`,
      dayIndex: noticeDay,
      instrument: policy.id,
      headline: `DIVIDEND NOTICE: ${label} declares ${perShare}/sh cash dividend — Ex-Date: ${formatShortDate(dateForDay(exDay))} | Payout: ${formatShortDate(dateForDay(payoutDay))} (10% final tax)`,
    });
  }
  return notices.sort((a, b) => b.dayIndex - a.dayIndex);
}

export function formatDividendQuantity(id: DividendId, quantity: number): string {
  if (isFundId(id)) return `${(quantity / 1_000_000).toLocaleString("en-PH", { maximumFractionDigits: 4 })} u`;
  return `${quantity.toLocaleString("en-PH")} sh`;
}
