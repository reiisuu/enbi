import { describe, expect, it } from "vitest";
import { FINAL_TAX_BPS, SAVINGS_TIERS } from "../data/savings.ts";
import {
  DEFAULT_PROJECTION_INPUTS,
  monthlyInterestOn,
  netEffectivePct,
  netYearlyMultiplier,
  projectCashflows,
} from "./projections.ts";

describe("netYearlyMultiplier", () => {
  it("applies the 20% final tax to the gross rate", () => {
    expect(netYearlyMultiplier(350)).toBeCloseTo(1 + 0.035 * (1 - FINAL_TAX_BPS / 10_000), 10);
    expect(netEffectivePct(350)).toBeCloseTo(2.8, 10);
    expect(netEffectivePct(6.25)).toBeCloseTo(0.05, 10);
  });
});

describe("monthlyInterestOn", () => {
  it("matches Sandbox-style after-tax monthly interest for fractional bps", () => {
    const balance = 1_200_000; // ₱12,000
    expect(monthlyInterestOn(balance, 6.25)).toBe(
      Math.floor((balance * 6.25 * (10_000 - FINAL_TAX_BPS)) / (12 * 10_000 * 10_000)),
    );
    expect(monthlyInterestOn(balance, 350)).toBeGreaterThan(monthlyInterestOn(balance, 6.25));
  });
});

describe("projectCashflows", () => {
  it("compounds monthly contributions and keeps HYSA ahead of traditional", () => {
    const series = projectCashflows({
      startingInvest: 0,
      startingSavings: 0,
      monthlyInvest: 100_000,
      monthlySavings: 50_000,
      portfolioReturnPct: 10,
      years: 5,
      hysaRateBps: 350,
      traditionalRateBps: 6.25,
    });

    expect(series.years).toHaveLength(6);
    expect(series.years[0]).toEqual({
      year: 0,
      portfolio: 0,
      hysa: 0,
      traditional: 0,
      investDeposited: 0,
      savingsDeposited: 0,
    });

    expect(series.final.year).toBe(5);
    expect(series.final.investDeposited).toBe(5 * 12 * 100_000);
    expect(series.final.savingsDeposited).toBe(5 * 12 * 50_000);
    expect(series.final.portfolio).toBeGreaterThan(series.final.investDeposited);
    expect(series.savings.hysaFinal).toBeGreaterThan(series.savings.traditionalFinal);
    expect(series.savings.hysaAdvantage).toBe(series.savings.hysaFinal - series.savings.traditionalFinal);
    expect(series.savings.hysaInterest).toBe(series.savings.hysaFinal - series.savings.deposited);
  });

  it("uses independent monthly amounts and leaves defaults untouched", () => {
    const series = projectCashflows({
      monthlyInvest: 200_000,
      monthlySavings: 0,
      portfolioReturnPct: 0,
      years: 1,
    });
    expect(series.final.portfolio).toBe(12 * 200_000);
    expect(series.final.hysa).toBe(0);
    expect(DEFAULT_PROJECTION_INPUTS.years).toBe(5);
    expect(DEFAULT_PROJECTION_INPUTS.hysaRateBps).toBe(SAVINGS_TIERS.hysa.rateBps);
    expect(DEFAULT_PROJECTION_INPUTS.traditionalRateBps).toBe(SAVINGS_TIERS.traditional.rateBps);
    expect(DEFAULT_PROJECTION_INPUTS.hysaRateBps - DEFAULT_PROJECTION_INPUTS.traditionalRateBps).toBe(375);
  });
});
