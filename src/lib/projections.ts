import { FINAL_TAX_BPS, SAVINGS_TIERS } from "../data/savings.ts";

/** Supported what-if horizons on the Projections tab. */
export const PROJECTION_HORIZONS = [1, 3, 5, 10] as const;
export type ProjectionHorizon = (typeof PROJECTION_HORIZONS)[number];

/** Quick peso chips for monthly contribution fields (centavos). */
export const MONTHLY_PRESETS = [100_000, 300_000, 500_000, 1_000_000] as const;

/** Typical PH digital-bank HYSA base rates (bps before the 20% final tax). */
export const HYSA_RATE_PRESETS = [...new Set([300, 350, SAVINGS_TIERS.hysa.rateBps])].sort((a, b) => a - b);

/** Inputs for the what-if Projections tab. All money values are centavos. */
export interface ProjectionInputs {
  /** Optional starting nest egg for the investment curve, in centavos. */
  startingInvest: number;
  /** Optional starting nest egg for the savings comparison, in centavos. */
  startingSavings: number;
  /** Monthly amount routed to brokerage / investments, in centavos. */
  monthlyInvest: number;
  /** Monthly amount routed to savings (same for HYSA and traditional), in centavos. */
  monthlySavings: number;
  /** Expected annual portfolio return, in percent (e.g. 8 = 8%). */
  portfolioReturnPct: number;
  /** Horizon in whole years. */
  years: ProjectionHorizon;
  /**
   * HYSA yearly rate before tax, in basis points.
   * Default matches Live Sandbox HYSA (`SAVINGS_TIERS.hysa.rateBps`).
   */
  hysaRateBps: number;
  /**
   * Traditional bank yearly rate before tax, in basis points (may be fractional).
   * Default matches Live Sandbox Traditional Bank (`SAVINGS_TIERS.traditional.rateBps`).
   */
  traditionalRateBps: number;
}

export interface ProjectionPoint {
  year: number;
  portfolio: number;
  hysa: number;
  traditional: number;
  investDeposited: number;
  savingsDeposited: number;
}

export interface SavingsComparison {
  deposited: number;
  hysaFinal: number;
  traditionalFinal: number;
  hysaInterest: number;
  traditionalInterest: number;
  hysaAdvantage: number;
}

export interface ProjectionSeries {
  years: ProjectionPoint[];
  final: ProjectionPoint;
  savings: SavingsComparison;
  portfolioInterest: number;
}

export const DEFAULT_PROJECTION_INPUTS: ProjectionInputs = {
  startingInvest: 0,
  startingSavings: 0,
  monthlyInvest: 500_000, // ₱5,000 / mo
  monthlySavings: 300_000, // ₱3,000 / mo
  portfolioReturnPct: 8,
  years: 5,
  hysaRateBps: SAVINGS_TIERS.hysa.rateBps,
  traditionalRateBps: SAVINGS_TIERS.traditional.rateBps,
};

/** Net yearly multiplier after the 20% final withholding tax on bank interest. */
export function netYearlyMultiplier(rateBps: number): number {
  const gross = rateBps / 10_000;
  return 1 + gross * (1 - FINAL_TAX_BPS / 10_000);
}

/** Net effective annual percent after 20% FWT (e.g. 350 bps → 2.8). */
export function netEffectivePct(rateBps: number): number {
  return (rateBps / 100) * (1 - FINAL_TAX_BPS / 10_000);
}

function clampHorizon(value: number): ProjectionHorizon {
  if ((PROJECTION_HORIZONS as readonly number[]).includes(value)) return value as ProjectionHorizon;
  return DEFAULT_PROJECTION_INPUTS.years;
}

function nonNeg(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function nonNegRate(value: number, fallback: number): number {
  if (!Number.isFinite(value) || value < 0) return fallback;
  return value;
}

export function normalizeProjectionInputs(raw: Partial<ProjectionInputs>): ProjectionInputs {
  return {
    startingInvest: nonNeg(raw.startingInvest ?? DEFAULT_PROJECTION_INPUTS.startingInvest),
    startingSavings: nonNeg(raw.startingSavings ?? DEFAULT_PROJECTION_INPUTS.startingSavings),
    monthlyInvest: nonNeg(raw.monthlyInvest ?? DEFAULT_PROJECTION_INPUTS.monthlyInvest),
    monthlySavings: nonNeg(raw.monthlySavings ?? DEFAULT_PROJECTION_INPUTS.monthlySavings),
    portfolioReturnPct: Number.isFinite(raw.portfolioReturnPct)
      ? Math.min(30, Math.max(0, raw.portfolioReturnPct as number))
      : DEFAULT_PROJECTION_INPUTS.portfolioReturnPct,
    years: clampHorizon(raw.years ?? DEFAULT_PROJECTION_INPUTS.years),
    hysaRateBps: nonNegRate(raw.hysaRateBps as number, DEFAULT_PROJECTION_INPUTS.hysaRateBps),
    traditionalRateBps: nonNegRate(raw.traditionalRateBps as number, DEFAULT_PROJECTION_INPUTS.traditionalRateBps),
  };
}

/** One month of interest after 20% FWT, matching Sandbox integer-centavo style. */
export function monthlyInterestOn(balance: number, rateBps: number): number {
  if (balance <= 0 || rateBps <= 0) return 0;
  return Math.floor((balance * rateBps * (10_000 - FINAL_TAX_BPS)) / (12 * 10_000 * 10_000));
}

function monthlyPortfolioGain(balance: number, annualPct: number): number {
  if (balance <= 0 || annualPct <= 0) return 0;
  return Math.floor((balance * annualPct) / (100 * 12));
}

/**
 * Monthly contribution projection.
 * Each month: add the contribution, then apply one month of net interest / return.
 * Chart series keep yearly snapshots (plus the starting point).
 */
export function projectCashflows(raw: Partial<ProjectionInputs> = {}): ProjectionSeries {
  const inputs = normalizeProjectionInputs(raw);
  const months = inputs.years * 12;

  let portfolio = inputs.startingInvest;
  let hysa = inputs.startingSavings;
  let traditional = inputs.startingSavings;
  let investDeposited = inputs.startingInvest;
  let savingsDeposited = inputs.startingSavings;

  const years: ProjectionPoint[] = [
    { year: 0, portfolio, hysa, traditional, investDeposited, savingsDeposited },
  ];

  for (let month = 1; month <= months; month++) {
    if (inputs.monthlyInvest > 0) {
      portfolio += inputs.monthlyInvest;
      investDeposited += inputs.monthlyInvest;
    }
    if (inputs.monthlySavings > 0) {
      hysa += inputs.monthlySavings;
      traditional += inputs.monthlySavings;
      savingsDeposited += inputs.monthlySavings;
    }

    portfolio += monthlyPortfolioGain(portfolio, inputs.portfolioReturnPct);
    hysa += monthlyInterestOn(hysa, inputs.hysaRateBps);
    traditional += monthlyInterestOn(traditional, inputs.traditionalRateBps);

    if (month % 12 === 0) {
      years.push({
        year: month / 12,
        portfolio,
        hysa,
        traditional,
        investDeposited,
        savingsDeposited,
      });
    }
  }

  const final = years[years.length - 1]!;
  return {
    years,
    final,
    savings: {
      deposited: final.savingsDeposited,
      hysaFinal: final.hysa,
      traditionalFinal: final.traditional,
      hysaInterest: final.hysa - final.savingsDeposited,
      traditionalInterest: final.traditional - final.savingsDeposited,
      hysaAdvantage: final.hysa - final.traditional,
    },
    portfolioInterest: final.portfolio - final.investDeposited,
  };
}
