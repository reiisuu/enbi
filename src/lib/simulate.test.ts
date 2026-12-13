import { describe, expect, it } from "vitest";
import { PRESET_IDS, PRESETS } from "../data/funds.ts";
import { daysBetween, START_DATE } from "./calendar.ts";
import { priceOn } from "./prices.ts";
import {
  buildRecap,
  buy,
  buyFund,
  canAdvance,
  canSkipToDividendPayout,
  canTransfer,
  collectPayday,
  costBasis,
  currentDate,
  DEFAULT_PAYDAY,
  deposited,
  fundCap,
  fundTradeError,
  holdings,
  initState,
  interestEarned,
  invested,
  isSimState,
  MAX_PAYDAY,
  MICRO,
  MIN_PAYDAY,
  monthlyInterest,
  monthStartsBetween,
  netWorth,
  nextDay,
  nextDividendPayoutDate,
  paydayDaysBetween,
  paydaysCollected,
  quickPayday,
  rescaleAllocation,
  savingsDelta,
  savingsUnder,
  sell,
  sellFund,
  setAutoInvest,
  setBrokerageAmount,
  setFundAmount,
  setMode,
  setPaydayAmount,
  setSavingsAmount,
  setSavingsTier,
  skipToDividendPayout,
  skipToPayday,
  splitDeposit,
  clampPaydaySplit,
  sum,
  tradeError,
  transfer,
  transferError,
  unitsFor,
  unitValue,
  valueSeries,
  type SimState,
} from "./simulate.ts";
import { dividendPolicy } from "../data/dividends.ts";

function quick(paydays: number, state: SimState = initState("ev-basics", DEFAULT_PAYDAY, "quick")): SimState {
  let next = state;
  for (let i = 0; i < paydays; i++) next = quickPayday(next);
  return next;
}

/** Quick-mode run with all bank cash moved into Buying Power so trades can be tested. */
function withCash(paydays = 3): SimState {
  let state = initState("ev-basics", DEFAULT_PAYDAY, "quick");
  state = { ...state, autoInvest: false, allocation: { "safe-saver": 0, "dividend-builder": 0, "growth-index": 0 } };
  state = quick(paydays, state);
  return transfer(state, "bank", "investing", state.bankBalance);
}

describe("splitDeposit", () => {
  it("splits 33/33/34 of ₱1,000.00 exactly", () => {
    const split = splitDeposit(100000, { "safe-saver": 33, "dividend-builder": 33, "growth-index": 34 });
    expect(split).toEqual({ "safe-saver": 33000, "dividend-builder": 33000, "growth-index": 34000 });
    expect(sum(split)).toBe(100000);
  });

  it("puts the leftover centavo in growth-index when the split is uneven", () => {
    const split = splitDeposit(100001, { "safe-saver": 33, "dividend-builder": 33, "growth-index": 34 });
    expect(split).toEqual({ "safe-saver": 33000, "dividend-builder": 33000, "growth-index": 34001 });
    expect(sum(split)).toBe(100001);
  });

  it("always sums to the deposit for every preset", () => {
    for (const preset of PRESET_IDS) {
      expect(sum(splitDeposit(DEFAULT_PAYDAY, PRESETS[preset].percentages))).toBe(DEFAULT_PAYDAY);
    }
  });
});

describe("fixed-point fund units", () => {
  it("values ₱333.33 bought at ₱97.13 within one centavo", () => {
    const units = unitsFor(33333, 9713);
    expect(Number.isSafeInteger(units)).toBe(true);
    expect(Math.abs(unitValue(units, 9713) - 33333)).toBeLessThanOrEqual(1);
  });

  it("rounds units down so a purchase never creates money", () => {
    for (const [amount, price] of [
      [1, 3],
      [100, 7],
      [33333, 9713],
      [20_000_000, 101],
    ] as const) {
      expect(unitValue(unitsFor(amount, price), price)).toBeLessThanOrEqual(amount);
    }
  });

  it("keeps every value a safe integer after 1,000 paydays of the maximum amount", () => {
    let state = initState("ev-basics", MAX_PAYDAY, "quick");
    state = quick(1000, state);
    expect(Number.isSafeInteger(state.bankBalance)).toBe(true);
    expect(Number.isSafeInteger(state.investingCash)).toBe(true);
    expect(Number.isSafeInteger(state.savingsBalance)).toBe(true);
    expect(Number.isSafeInteger(netWorth(state))).toBe(true);
    expect(state.bankBalance).toBe(1000 * MAX_PAYDAY);
    expect(deposited(state)).toBe(1000 * MAX_PAYDAY);
    expect(isSimState(state)).toBe(true);
  });

  it("uses BigInt so products beyond MAX_SAFE_INTEGER stay exact", () => {
    const microUnits = 9_000_000_000_000;
    const price = 987_654;
    expect(microUnits * price).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    const expected = Number((BigInt(microUnits) * BigInt(price) + BigInt(MICRO / 2)) / BigInt(MICRO));
    expect(unitValue(microUnits, price)).toBe(expected);
    expect(unitsFor(Number.MAX_SAFE_INTEGER, 1)).toBe(Number.MAX_SAFE_INTEGER * MICRO);
  });
});

describe("allocation", () => {
  const budget = 100_000;
  const allocation = { "safe-saver": 30_000, "dividend-builder": 20_000, "growth-index": 10_000 };

  it("changes one fund without touching the others", () => {
    const next = setFundAmount(allocation, "growth-index", 25_000, budget);
    expect(next).toEqual({ "safe-saver": 30_000, "dividend-builder": 20_000, "growth-index": 25_000 });
  });

  it("clamps to what is left of Buying Power", () => {
    expect(fundCap(allocation, "growth-index", budget)).toBe(50_000);
    expect(setFundAmount(allocation, "growth-index", 90_000, budget)["growth-index"]).toBe(50_000);
    expect(setFundAmount(allocation, "growth-index", -5, budget)["growth-index"]).toBe(0);
    expect(setFundAmount(allocation, "growth-index", Number.NaN, budget)["growth-index"]).toBe(0);
    const full = setFundAmount(allocation, "safe-saver", 999_999, budget);
    expect(sum(full)).toBe(budget);
  });

  it("rescales proportionally when Buying Power drops below the split", () => {
    const rescaled = rescaleAllocation({ "safe-saver": 33_333, "dividend-builder": 33_333, "growth-index": 33_334 }, 50_000);
    expect(sum(rescaled)).toBe(50_000);
    expect(rescaled["safe-saver"]).toBe(16_666);
    expect(rescaled["dividend-builder"]).toBe(16_666);
    expect(rescaled["growth-index"]).toBe(16_668);
  });

  it("keeps the split when it still fits", () => {
    expect(rescaleAllocation(allocation, 70_000)).toBe(allocation);
  });

  it("clamps the payday amount without rescaling a zero allocation", () => {
    const state = initState();
    expect(setPaydayAmount(state, 1).paydayAmount).toBe(MIN_PAYDAY);
    expect(setPaydayAmount(state, 10 ** 12).paydayAmount).toBe(MAX_PAYDAY);
    const lowered = setPaydayAmount(state, MIN_PAYDAY);
    expect(sum(lowered.allocation)).toBe(0);
    expect(lowered.investingCash).toBe(0);
  });
});

describe("realistic mode", () => {
  it("starts on the fixed start date with no money", () => {
    const state = initState();
    expect(currentDate(state)).toBe(START_DATE);
    expect(netWorth(state)).toBe(0);
    expect(collectPayday(state)).toBe(state);
  });

  it("only allows collecting on a payday, and only once", () => {
    let state = skipToPayday(initState());
    expect(currentDate(state)).toBe("2027-01-15");
    expect(canAdvance(state)).toBe(false);
    expect(nextDay(state)).toBe(state);

    state = collectPayday(state);
    expect(deposited(state)).toBe(DEFAULT_PAYDAY);
    expect(state.bankBalance).toBe(DEFAULT_PAYDAY);
    expect(collectPayday(state)).toBe(state);
    expect(canAdvance(state)).toBe(true);

    state = collectPayday(skipToPayday(state));
    expect(currentDate(state)).toBe("2027-01-30");
    expect(deposited(state)).toBe(2 * DEFAULT_PAYDAY);
    expect(state.bankBalance).toBe(2 * DEFAULT_PAYDAY);
  });

  it("moves one day at a time", () => {
    const state = nextDay(nextDay(initState()));
    expect(currentDate(state)).toBe("2027-01-03");
  });

  it("lands 100% of payday in the bank with holdings unchanged", () => {
    let state = initState();
    state = collectPayday(skipToPayday(state));
    expect(state.bankBalance).toBe(DEFAULT_PAYDAY);
    expect(state.savingsBalance).toBe(0);
    expect(state.investingCash).toBe(0);
    expect(sum(state.fundUnits)).toBe(0);
    expect(state.ledger[0]).toEqual({ kind: "payday", day: state.day, amount: DEFAULT_PAYDAY });
  });

  it("refuses quick paydays", () => {
    const state = initState();
    expect(quickPayday(state)).toBe(state);
  });
});

describe("quick mode", () => {
  it("moves one month and deposits one payday per click into the bank", () => {
    const state = quick(3);
    expect(currentDate(state)).toBe("2027-04-01");
    expect(deposited(state)).toBe(3 * DEFAULT_PAYDAY);
    expect(state.bankBalance).toBe(3 * DEFAULT_PAYDAY);
    expect(state.investingCash).toBe(0);
    expect(state.savingsBalance).toBe(0);
  });

  it("can switch modes without losing money", () => {
    const state = setMode(quick(2), "realistic");
    expect(deposited(state)).toBe(2 * DEFAULT_PAYDAY);
    expect(currentDate(skipToPayday(state))).toBe("2027-03-15");
  });

  it("gives the same output for the same input", () => {
    expect(quick(12)).toEqual(quick(12));
  });
});

describe("skip to dividend payout", () => {
  it("is available in realistic mode and names the next payout date", () => {
    const state = initState();
    expect(canSkipToDividendPayout(state)).toBe(true);
    expect(nextDividendPayoutDate(state)).toBe("2027-01-19");
    expect(canSkipToDividendPayout(setMode(state, "quick"))).toBe(false);
    expect(skipToDividendPayout(setMode(state, "quick"))).toEqual(setMode(state, "quick"));
  });

  it("auto-collects intervening paydays with the Auto-Invest split and lands on payout day", () => {
    const anit = dividendPolicy("ANIT")!;
    const payoutDay = anit.firstExDay + anit.payoutLagDays;
    expect(paydayDaysBetween(START_DATE, 1, payoutDay)).toEqual([14]);

    let state = setAutoInvest(initState("ev-basics", DEFAULT_PAYDAY, "realistic"), true);
    state = setSavingsAmount(state, 20_000);
    state = setBrokerageAmount(state, 40_000);
    const split = clampPaydaySplit(DEFAULT_PAYDAY, 20_000, 40_000);

    state = skipToDividendPayout(state);
    expect(state.day).toBe(payoutDay);
    expect(paydaysCollected(state)).toBe(1);
    expect(state.bankBalance).toBe(split.bank);
    expect(state.savingsBalance).toBe(split.savings);
    expect(state.investingCash).toBe(split.brokerage);
    expect(state.ledger.filter((entry) => entry.kind === "payday")).toEqual([
      { kind: "payday", day: 14, amount: DEFAULT_PAYDAY },
    ]);
    expect(state.ledger.filter((entry) => entry.kind === "transfer")).toEqual([
      { kind: "transfer", day: 14, from: "bank", to: "savings", amount: split.savings },
      { kind: "transfer", day: 14, from: "bank", to: "investing", amount: split.brokerage },
    ]);
  });

  it("credits holdings dividends after skipped paydays and matches manual click-through", () => {
    const anit = dividendPolicy("ANIT")!;
    const payoutDay = anit.firstExDay + anit.payoutLagDays;

    let funded: SimState = {
      ...initState("ev-basics", DEFAULT_PAYDAY, "realistic"),
      autoInvest: true,
      savingsAmount: 20_000,
      brokerageAmount: 40_000,
      investingCash: 1_000_000,
      lastPaydayDay: 0,
      history: [{ day: 0, netWorth: 1_000_000, deposited: 0 }],
    };
    funded = buy(funded, "ANIT", 50);

    const skipped = skipToDividendPayout(funded);
    expect(skipped.day).toBe(payoutDay);
    expect(skipped.ledger.find((row) => row.kind === "dividend" && row.id === "ANIT")).toEqual({
      kind: "dividend",
      day: payoutDay,
      id: "ANIT",
      quantity: 50,
      gross: 6_000,
      tax: 600,
      net: 5_400,
    });

    let manual = funded;
    manual = collectPayday(skipToPayday(manual));
    while (manual.day < payoutDay) {
      if (canAdvance(manual)) manual = nextDay(manual);
      else manual = collectPayday(manual);
    }
    expect(skipped.bankBalance).toBe(manual.bankBalance);
    expect(skipped.savingsBalance).toBe(manual.savingsBalance);
    expect(skipped.investingCash).toBe(manual.investingCash);
    expect(skipped.ledger.filter((row) => row.kind === "payday")).toEqual(
      manual.ledger.filter((row) => row.kind === "payday"),
    );
    expect(skipped.ledger.filter((row) => row.kind === "dividend")).toEqual(
      manual.ledger.filter((row) => row.kind === "dividend"),
    );
  });

  it("still processes at least one payday when none fall before the next payout", () => {
    let state = collectPayday(skipToPayday(initState()));
    expect(state.day).toBe(14);
    expect(nextDividendPayoutDate(state)).toBe("2027-01-19");
    expect(paydayDaysBetween(START_DATE, state.day + 1, 18)).toEqual([]);

    state = setAutoInvest(state, true);
    state = setSavingsAmount(state, 20_000);
    state = setBrokerageAmount(state, 40_000);
    const beforePaydays = paydaysCollected(state);
    const split = clampPaydaySplit(DEFAULT_PAYDAY, 20_000, 40_000);

    state = skipToDividendPayout(state);
    expect(paydaysCollected(state)).toBe(beforePaydays + 1);
    expect(state.day).toBe(29);
    expect(state.ledger.some((row) => row.kind === "payday" && row.day === 29)).toBe(true);
    expect(state.ledger.some((row) => row.kind === "transfer" && row.day === 29 && row.to === "savings")).toBe(true);
    expect(state.ledger.some((row) => row.kind === "transfer" && row.day === 29 && row.to === "investing")).toBe(true);
    expect(state.bankBalance).toBe(DEFAULT_PAYDAY + split.bank);
    expect(state.savingsBalance).toBe(split.savings);
    expect(state.investingCash).toBe(split.brokerage);
  });
});

describe("auto-invest payday split", () => {
  it("routes independent peso amounts and logs transfers", () => {
    let state = setAutoInvest(initState("ev-basics", DEFAULT_PAYDAY, "quick"), true);
    state = setSavingsAmount(state, 20_000);
    state = setBrokerageAmount(state, 40_000);
    const expected = clampPaydaySplit(DEFAULT_PAYDAY, 20_000, 40_000);
    expect(expected.bank + expected.savings + expected.brokerage).toBe(DEFAULT_PAYDAY);

    state = quickPayday(state);
    expect(state.bankBalance).toBe(expected.bank);
    expect(state.savingsBalance).toBe(expected.savings);
    expect(state.investingCash).toBe(expected.brokerage);
    expect(state.ledger.filter((entry) => entry.kind === "transfer")).toEqual([
      { kind: "transfer", day: state.day, from: "bank", to: "savings", amount: expected.savings },
      { kind: "transfer", day: state.day, from: "bank", to: "investing", amount: expected.brokerage },
    ]);
    expect(invested(state)).toBe(0);
  });

  it("keeps 100% in the bank when auto-invest is off", () => {
    let state = withCash(1);
    const units = { ...state.fundUnits };
    state = setAutoInvest(state, false);
    state = quickPayday(state);
    expect(state.fundUnits).toEqual(units);
    expect(state.bankBalance).toBe(DEFAULT_PAYDAY);
    expect(state.ledger.filter((entry) => entry.kind === "transfer" && entry.day === state.day)).toEqual([]);
  });

  it("moves each slider independently without rewriting the other", () => {
    let state = initState("ev-basics", DEFAULT_PAYDAY, "quick");
    state = setBrokerageAmount(state, 40_000);
    state = setSavingsAmount(state, 50_000);
    expect(state.brokerageAmount).toBe(40_000);
    expect(state.savingsAmount).toBe(50_000);

    state = setSavingsAmount(state, 90_000);
    expect(state.savingsAmount).toBe(60_000);
    expect(state.brokerageAmount).toBe(40_000);
  });

  it("clamps allocations when payday amount drops", () => {
    let state = setSavingsAmount(setBrokerageAmount(initState(), 40_000), 30_000);
    state = setPaydayAmount(state, 50_000);
    expect(state.savingsAmount + state.brokerageAmount).toBeLessThanOrEqual(50_000);
    expect(state.savingsAmount).toBe(30_000);
    expect(state.brokerageAmount).toBe(20_000);
  });
});

describe("trades", () => {
  it("refuses share counts that are not whole numbers of at least 1", () => {
    const state = withCash();
    for (const shares of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(tradeError(state, "KAPE", shares, "buy")).not.toBeNull();
      expect(buy(state, "KAPE", shares)).toBe(state);
    }
  });

  it("refuses unknown tickers and orders larger than cash", () => {
    const state = withCash(1);
    expect(tradeError(state, "BDO", 1, "buy")).not.toBeNull();
    expect(tradeError(state, "KAPE", 10_000, "buy")).toBe("Not enough investing cash for this order.");
  });

  it("hints to transfer from bank when Buying Power is short but bank has cash", () => {
    expect(tradeError(initState("ev-basics", DEFAULT_PAYDAY, "quick"), "KAPE", 1, "buy")).toBe(
      "Not enough investing cash for this order.",
    );
    expect(tradeError(quick(1), "KAPE", 1, "buy")).toContain("Transfer from your Bank Account");
  });

  it("buys and sells a single share", () => {
    const start = withCash();
    const price = priceOn("KAPE", start.day);
    const bought = buy(start, "KAPE", 1);
    expect(bought.stockShares.KAPE).toBe(1);
    expect(bought.investingCash).toBe(start.investingCash - price);
    expect(netWorth(bought)).toBe(netWorth(start));

    expect(tradeError(bought, "KAPE", 2, "sell")).toBe("You do not own that many shares.");
    const sold = sell(bought, "KAPE", 1);
    expect(sold.stockShares.KAPE).toBe(0);
    expect(sold.investingCash).toBe(start.investingCash);
  });

  it("reports the best performer and replays the ledger", () => {
    const state = quick(6, buy(withCash(), "MINA", 10));
    const recap = buildRecap(state);
    expect(recap.paydays).toBe(9);
    expect(recap.bankBalance).toBe(6 * DEFAULT_PAYDAY);
    expect(recap.best).not.toBeNull();
    const series = valueSeries(state);
    expect(series).toHaveLength(state.day + 1);
    expect(series.at(-1)?.total).toBe(netWorth(state));
    expect(series.at(-1)?.bank).toBe(state.bankBalance);
    expect(daysBetween(START_DATE, currentDate(state))).toBe(state.day);
  });
});

describe("isSimState", () => {
  it("accepts a real run", () => {
    expect(isSimState(quick(3))).toBe(true);
  });

  it("rejects unsafe or negative units and bad shapes", () => {
    const state = quick(2);
    expect(isSimState({ ...state, fundUnits: { ...state.fundUnits, "safe-saver": -1 } })).toBe(false);
    expect(isSimState({ ...state, fundUnits: { ...state.fundUnits, "safe-saver": 2 ** 60 } })).toBe(false);
    expect(isSimState({ ...state, stockShares: { ...state.stockShares, KAPE: 1.5 } })).toBe(false);
    expect(isSimState({ ...state, stockShares: { ...state.stockShares, BDO: 1 } })).toBe(false);
    expect(isSimState({ ...state, allocation: { ...state.allocation, "safe-saver": 1 }, investingCash: 0 })).toBe(false);
    expect(isSimState({ ...state, version: 1 })).toBe(false);
    expect(isSimState({ ...state, version: 5 })).toBe(false);
    expect(isSimState({ ...state, startDate: "2027-02-30" })).toBe(false);
    expect(isSimState({ ...state, ledger: [{ kind: "buy", day: 0, ticker: "KAPE", shares: 0, price: 100 }] })).toBe(false);
  });

  it("rejects older versions and malformed v6 fields", () => {
    const state = quick(2);
    const { bankBalance, ...rest } = state;
    expect(isSimState({ ...rest, version: 5 })).toBe(false);
    expect(isSimState({ ...state, savingsAmount: state.paydayAmount, brokerageAmount: 1 })).toBe(false);
    expect(isSimState({ ...state, savingsTier: "crypto" })).toBe(false);
    expect(isSimState({ ...state, autoInvest: "yes" })).toBe(false);
    expect(isSimState({ ...state, bankBalance: -1 })).toBe(false);
    expect(isSimState({ ...state, savingsBalance: -1 })).toBe(false);
    expect(isSimState({ ...state, ledger: [{ kind: "transfer", day: 0, from: "savings", to: "investing", amount: 5 }] })).toBe(false);
    expect(isSimState({ ...state, ledger: [{ kind: "transfer", day: 0, from: "bank", to: "checking", amount: 5 }] })).toBe(false);
    expect(isSimState({ ...state, ledger: [{ kind: "fund-sell", day: 0, id: "bitcoin", amount: 5, units: 5 }] })).toBe(false);
    void bankBalance;
  });
});

describe("savings interest", () => {
  it("credits one month of interest after the 20% final tax", () => {
    expect(monthlyInterest(1_000_000, "hysa")).toBe(2_666);
    expect(monthlyInterest(1_000_000, "traditional")).toBe(166);
    expect(monthlyInterest(0, "hysa")).toBe(0);
  });

  it("finds every first-of-month passed in a jump", () => {
    expect(monthStartsBetween(0, 90)).toEqual([31, 59, 90]);
    expect(monthStartsBetween(31, 58)).toEqual([]);
  });

  it("credits interest when the calendar crosses the 1st of a month", () => {
    let state = initState();
    state = collectPayday(skipToPayday(state));
    state = transfer(state, "bank", "savings", 40_000);
    state = collectPayday(skipToPayday(state));
    const before = state.savingsBalance;
    expect(before).toBe(40_000);
    state = skipToPayday(state);
    expect(currentDate(state)).toBe("2027-02-15");
    const credited = state.ledger.filter((entry) => entry.kind === "interest");
    expect(credited).toEqual([{ kind: "interest", day: 31, amount: monthlyInterest(before, "hysa") }]);
    expect(state.savingsBalance).toBe(before + monthlyInterest(before, "hysa"));
  });

  it("credits every month in a long quick-mode run and keeps the replay in sync", () => {
    let state = quick(1);
    state = transfer(state, "bank", "savings", state.bankBalance);
    state = quick(11, state);
    const interestDays = state.ledger.filter((entry) => entry.kind === "interest").map((entry) => entry.day);
    expect(interestDays.length).toBeGreaterThan(0);
    expect(interestEarned(state)).toBeGreaterThan(0);
    expect(savingsUnder(state, "hysa")).toBe(state.savingsBalance);
  });

  it("compares a HYSA with a traditional bank on the same savings", () => {
    expect(savingsDelta(initState())).toBe(0);
    let hysa = quick(1);
    hysa = transfer(hysa, "bank", "savings", hysa.bankBalance);
    hysa = quick(11, hysa);

    let bank = setSavingsTier(initState("ev-basics", DEFAULT_PAYDAY, "quick"), "traditional");
    bank = quick(1, bank);
    bank = transfer(bank, "bank", "savings", bank.bankBalance);
    bank = quick(11, bank);

    expect(savingsUnder(bank, "traditional")).toBe(bank.savingsBalance);
    expect(hysa.savingsBalance).toBeGreaterThan(bank.savingsBalance);
    expect(savingsDelta(hysa)).toBe(hysa.savingsBalance - bank.savingsBalance);
    expect(savingsDelta(bank)).toBe(savingsDelta(hysa));
    expect(buildRecap(hysa).savingsDelta).toBe(savingsDelta(hysa));
  });
});

describe("transfers", () => {
  it("moves money bank↔savings and bank↔investing without changing net worth", () => {
    const start = withCash();
    expect(canTransfer("bank", "savings")).toBe(true);
    expect(canTransfer("savings", "investing")).toBe(false);

    const toSavings = transfer(start, "investing", "bank", 10_000);
    const parked = transfer(toSavings, "bank", "savings", 10_000);
    expect(parked.savingsBalance).toBe(start.savingsBalance + 10_000);
    expect(parked.investingCash).toBe(start.investingCash - 10_000);
    expect(netWorth(parked)).toBe(netWorth(start));

    const back = transfer(transfer(parked, "savings", "bank", 10_000), "bank", "investing", 10_000);
    expect(back.savingsBalance).toBe(start.savingsBalance);
    expect(back.investingCash).toBe(start.investingCash);
  });

  it("refuses bad amounts, overdrafts, and disallowed pairs", () => {
    const state = withCash(1);
    for (const amount of [0, -1, 1.5, Number.NaN]) {
      expect(transferError(state, "investing", "bank", amount)).not.toBeNull();
      expect(transfer(state, "investing", "bank", amount)).toBe(state);
    }
    expect(transferError(state, "savings", "investing", 1)).toBe("Move money through your bank account.");
    expect(transferError(state, "investing", "bank", state.investingCash + 1)).toBe("Not enough investing cash.");
    expect(transferError(state, "bank", "savings", state.bankBalance + 1)).toBe("Not enough in your bank account.");
  });

  it("keeps the HYSA replay in sync after transfers", () => {
    let state = quick(3);
    state = transfer(state, "bank", "savings", 50_000);
    state = quick(3, state);
    state = transfer(state, "savings", "bank", 1_000);
    state = quick(2, state);
    expect(savingsUnder(state, "hysa")).toBe(state.savingsBalance);
  });
});

describe("fund trading", () => {
  it("buys and sells a fund by peso amount from investing cash", () => {
    const start = withCash();
    const price = priceOn("growth-index", start.day);
    const bought = buyFund(start, "growth-index", 10_000);
    expect(bought.investingCash).toBe(start.investingCash - 10_000);
    expect(bought.fundUnits["growth-index"]).toBe(unitsFor(10_000, price));
    expect(netWorth(start) - netWorth(bought)).toBeLessThanOrEqual(1);

    const sold = sellFund(bought, "growth-index", "all");
    expect(sold.fundUnits["growth-index"]).toBe(0);
    expect(sold.investingCash).toBe(bought.investingCash + unitValue(bought.fundUnits["growth-index"], price));
    expect(holdings(sold)).toEqual([]);
  });

  it("sells part of a position and lowers the cost basis in proportion", () => {
    const bought = buyFund(withCash(), "dividend-builder", 20_000);
    const half = sellFund(bought, "dividend-builder", 10_000);
    expect(half.fundUnits["dividend-builder"]).toBeGreaterThan(0);
    expect(half.fundUnits["dividend-builder"]).toBeLessThan(bought.fundUnits["dividend-builder"]);
    const cost = costBasis(half.ledger)["dividend-builder"];
    expect(Math.abs(cost - 10_000)).toBeLessThanOrEqual(1);
  });

  it("refuses unknown funds, tiny orders, overdrafts, and oversells", () => {
    const state = withCash(1);
    expect(fundTradeError(state, "bitcoin", 10_000, "buy")).toBe("Unknown fund.");
    expect(fundTradeError(state, "safe-saver", 50, "buy")).not.toBeNull();
    expect(fundTradeError(state, "safe-saver", state.investingCash + 100, "buy")).toBe("Not enough investing cash for this order.");
    expect(fundTradeError(state, "safe-saver", 10_000, "sell")).toBe("You do not hold that much of this fund.");
    expect(fundTradeError(state, "safe-saver", "all", "sell")).toBe("You do not hold this fund.");
    expect(buyFund(state, "safe-saver", 50)).toBe(state);
    expect(sellFund(state, "safe-saver", "all")).toBe(state);
  });
});

describe("REIT trading", () => {
  it("trades REITs with investing cash and reports them as REIT holdings", () => {
    const start = withCash();
    const bought = buy(start, "ANIT", 5);
    expect(bought.investingCash).toBe(start.investingCash - 5 * priceOn("ANIT", start.day));
    expect(holdings(bought).find((row) => row.id === "ANIT")?.kind).toBe("reit");
    expect(sell(bought, "ANIT", 5).investingCash).toBe(start.investingCash);
  });
});

describe("net worth", () => {
  it("adds bank, savings, investing cash, and holdings", () => {
    let state = quick(4);
    state = transfer(state, "bank", "savings", 20_000);
    state = transfer(state, "bank", "investing", 30_000);
    state = buyFund(buy(state, "TALA", 1), "safe-saver", 1_000);
    state = quick(2, state);
    expect(netWorth(state)).toBe(state.bankBalance + state.savingsBalance + state.investingCash + invested(state));
    const last = valueSeries(state).at(-1);
    expect(last?.bank).toBe(state.bankBalance);
    expect(last?.savings).toBe(state.savingsBalance);
    expect(last?.investingCash).toBe(state.investingCash);
    expect(last?.invested).toBe(invested(state));
    expect(last?.total).toBe(netWorth(state));
    expect(isSimState(state)).toBe(true);
  });
});
