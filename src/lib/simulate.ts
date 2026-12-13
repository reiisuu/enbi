import {
  DIVIDEND_TAX_BPS,
  dividendGross,
  dividendLabel,
  dividendPayoutsBetween,
  isDividendId,
  nextDividendPayoutDay,
  withholdDividendTax,
  type DividendId,
} from "../data/dividends.ts";
import { FUND_IDS, FUNDS, DEFAULT_PRESET, PRESET_IDS, PRESETS, isFundId, type FundId, type FundPercentages, type PresetId } from "../data/funds.ts";
import { DEFAULT_SAVINGS_TIER, FINAL_TAX_BPS, isSavingsTier, SAVINGS_TIERS, type SavingsTier } from "../data/savings.ts";
import { isTicker, STOCKS, TICKERS, type Ticker } from "../data/stocks.ts";
import { dateForDay, daysBetween, firstOfNextMonth, isPayday, nextPaydayAfter, START_DATE } from "./calendar.ts";
import { priceOn } from "./prices.ts";

export { DIVIDEND_TAX_BPS, dividendLabel, type DividendId };

/** Fund holdings are stored in micro-units: 1 unit = 1,000,000 micro-units. */
export const MICRO = 1_000_000;
const MICRO_BIG = BigInt(MICRO);

export const MIN_PAYDAY = 50_000;
export const MAX_PAYDAY = 20_000_000;
export const DEFAULT_PAYDAY = 100_000;
/** Smallest fund order, in centavos (₱1). */
export const MIN_FUND_ORDER = 100;

export type Mode = "realistic" | "quick";
export type Wallet = "bank" | "savings" | "investing";
/** Centavos per fund. */
export type FundAmounts = Record<FundId, number>;
export type ShareCounts = Record<Ticker, number>;

export type LedgerEntry =
  | { kind: "payday"; day: number; amount: number }
  | { kind: "interest"; day: number; amount: number }
  | { kind: "transfer"; day: number; from: Wallet; to: Wallet; amount: number }
  | { kind: "fund"; day: number; id: FundId; amount: number; units: number }
  | { kind: "fund-sell"; day: number; id: FundId; amount: number; units: number }
  | { kind: "buy" | "sell"; day: number; ticker: Ticker; shares: number; price: number }
  | {
      kind: "dividend";
      day: number;
      id: DividendId;
      /** Shares (stocks/REITs) or micro-units (funds) eligible before Ex-Date. */
      quantity: number;
      gross: number;
      tax: number;
      net: number;
    };

export interface Snapshot {
  day: number;
  netWorth: number;
  deposited: number;
}

export interface SimState {
  version: 6;
  mode: Mode;
  day: number;
  startDate: string;
  paydayAmount: number;
  savingsTier: SavingsTier;
  /**
   * When on, each payday routes `savingsAmount` → HYSA and
   * `brokerageAmount` → Buying Power; bank keeps the remainder.
   * Amounts are independent centavos capped by paydayAmount.
   */
  autoInvest: boolean;
  /** Centavos of each payday routed to HYSA. */
  savingsAmount: number;
  /** Centavos of each payday routed to Brokerage Buying Power. */
  brokerageAmount: number;
  /** How much of Buying Power to allocate into each fund, in centavos (Market / presets). */
  allocation: FundAmounts;
  /** Payroll / checking account. Paydays land here first. */
  bankBalance: number;
  savingsBalance: number;
  /** Brokerage Buying Power. */
  investingCash: number;
  fundUnits: FundAmounts;
  stockShares: ShareCounts;
  lastPaydayDay: number | null;
  ledger: LedgerEntry[];
  history: Snapshot[];
}

/** Defaults: 20% HYSA / 40% brokerage of the default payday. */
export const DEFAULT_SAVINGS_AMOUNT = Math.floor((DEFAULT_PAYDAY * 20) / 100);
export const DEFAULT_BROKERAGE_AMOUNT = Math.floor((DEFAULT_PAYDAY * 40) / 100);

const WALLETS: readonly Wallet[] = ["bank", "savings", "investing"];

function emptyFunds(): FundAmounts {
  return { "safe-saver": 0, "dividend-builder": 0, "growth-index": 0 };
}

function emptyShares(): ShareCounts {
  return Object.fromEntries(TICKERS.map((ticker) => [ticker, 0])) as ShareCounts;
}

export function sum(amounts: Record<string, number>): number {
  return Object.values(amounts).reduce((total, value) => total + value, 0);
}

export function isWallet(value: unknown): value is Wallet {
  return typeof value === "string" && (WALLETS as readonly string[]).includes(value);
}

/** Allowed transfer routes: everything goes through the bank. */
export function canTransfer(from: Wallet, to: Wallet): boolean {
  if (from === to) return false;
  return from === "bank" || to === "bank";
}

// ---------- Fixed-point fund units ----------

export function unitsFor(centavos: number, unitPrice: number): number {
  return Number((BigInt(centavos) * MICRO_BIG) / BigInt(unitPrice));
}

export function unitValue(microUnits: number, unitPrice: number): number {
  const product = BigInt(microUnits) * BigInt(unitPrice);
  return Number((product + MICRO_BIG / 2n) / MICRO_BIG);
}

// ---------- Payday split (Auto-Invest) ----------

function clampNonNegCentavos(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/**
 * Fits independent peso amounts into a payday without inventing new targets.
 * Each amount is capped by payday on its own; if they still overflow, the
 * excess is trimmed from brokerage only so a single slider edit path never
 * needs this helper (setters clamp the edited side alone).
 */
export function clampPaydaySplit(
  payday: number,
  savingsAmount: number,
  brokerageAmount: number,
): { bank: number; savings: number; brokerage: number } {
  const pay = clampNonNegCentavos(payday);
  let savings = Math.min(clampNonNegCentavos(savingsAmount), pay);
  let brokerage = Math.min(clampNonNegCentavos(brokerageAmount), pay);
  const overflow = savings + brokerage - pay;
  if (overflow > 0) {
    const cutBrokerage = Math.min(brokerage, overflow);
    brokerage -= cutBrokerage;
    savings -= overflow - cutBrokerage;
  }
  return { bank: pay - savings - brokerage, savings, brokerage };
}

export function paydaySplit(state: SimState): { bank: number; savings: number; brokerage: number } {
  return clampPaydaySplit(state.paydayAmount, state.savingsAmount, state.brokerageAmount);
}

/** Sets savings ₱ without changing brokerageAmount (cap = payday − brokerage). */
export function setSavingsAmount(state: SimState, amount: number): SimState {
  const max = Math.max(0, state.paydayAmount - clampNonNegCentavos(state.brokerageAmount));
  const savingsAmount = Math.min(clampNonNegCentavos(amount), max);
  return state.savingsAmount === savingsAmount ? state : { ...state, savingsAmount };
}

/** Sets brokerage ₱ without changing savingsAmount (cap = payday − savings). */
export function setBrokerageAmount(state: SimState, amount: number): SimState {
  const max = Math.max(0, state.paydayAmount - clampNonNegCentavos(state.savingsAmount));
  const brokerageAmount = Math.min(clampNonNegCentavos(amount), max);
  return state.brokerageAmount === brokerageAmount ? state : { ...state, brokerageAmount };
}

// ---------- Allocation (Buying Power budget) ----------

export function splitDeposit(deposit: number, percentages: FundPercentages): FundAmounts {
  const safe = Math.floor((deposit * percentages["safe-saver"]) / 100);
  const dividend = Math.floor((deposit * percentages["dividend-builder"]) / 100);
  return { "safe-saver": safe, "dividend-builder": dividend, "growth-index": deposit - safe - dividend };
}

export function presetAllocation(preset: PresetId, budget: number): FundAmounts {
  return splitDeposit(budget, PRESETS[preset].percentages);
}

export function presetForAllocation(allocation: FundAmounts, budget: number): PresetId | null {
  return (
    PRESET_IDS.find((preset) => {
      const target = presetAllocation(preset, budget);
      return FUND_IDS.every((id) => target[id] === allocation[id]);
    }) ?? null
  );
}

export function fundCap(allocation: FundAmounts, id: FundId, budget: number): number {
  const others = FUND_IDS.reduce((total, other) => (other === id ? total : total + allocation[other]), 0);
  return Math.max(0, budget - others);
}

export function setFundAmount(allocation: FundAmounts, id: FundId, amount: number, budget: number): FundAmounts {
  const wanted = Number.isFinite(amount) ? Math.round(amount) : 0;
  const clamped = Math.min(fundCap(allocation, id, budget), Math.max(0, wanted));
  return { ...allocation, [id]: clamped };
}

export function rescaleAllocation(allocation: FundAmounts, budget: number): FundAmounts {
  const total = sum(allocation);
  if (total <= budget) return allocation;
  const funded = FUND_IDS.filter((id) => allocation[id] > 0);
  const next = emptyFunds();
  let used = 0;
  funded.forEach((id, index) => {
    if (index === funded.length - 1) {
      next[id] = budget - used;
    } else {
      next[id] = Math.floor((allocation[id] * budget) / total);
      used += next[id];
    }
  });
  return next;
}

export function clampPayday(amount: number): number {
  if (!Number.isFinite(amount)) return DEFAULT_PAYDAY;
  return Math.min(MAX_PAYDAY, Math.max(MIN_PAYDAY, Math.round(amount)));
}

// ---------- Savings interest ----------

const MONTHLY_DENOMINATOR = 12n * 10_000n * 10_000n;

export function monthlyInterest(balance: number, tier: SavingsTier): number {
  if (balance <= 0) return 0;
  const net = BigInt(balance) * BigInt(SAVINGS_TIERS[tier].rateBps) * BigInt(10_000 - FINAL_TAX_BPS);
  return Number(net / MONTHLY_DENOMINATOR);
}

export function monthStartsBetween(fromDay: number, toDay: number, start: string = START_DATE): number[] {
  const days: number[] = [];
  let date = firstOfNextMonth(dateForDay(fromDay, start));
  let day = daysBetween(start, date);
  while (day <= toDay) {
    days.push(day);
    date = firstOfNextMonth(date);
    day = daysBetween(start, date);
  }
  return days;
}

/** Position size after all ledger activity with day < beforeDay (Ex-Date cutoff). */
export function quantityBeforeDay(ledger: readonly LedgerEntry[], id: DividendId, beforeDay: number): number {
  let qty = 0;
  for (const entry of ledger) {
    if (entry.day >= beforeDay) continue;
    if (isFundId(id)) {
      if (entry.kind === "fund" && entry.id === id) qty += entry.units;
      if (entry.kind === "fund-sell" && entry.id === id) qty -= entry.units;
    } else {
      if (entry.kind === "buy" && entry.ticker === id) qty += entry.shares;
      if (entry.kind === "sell" && entry.ticker === id) qty -= entry.shares;
    }
  }
  return Math.max(0, qty);
}

function advanceTo(state: SimState, toDay: number): SimState {
  let savingsBalance = state.savingsBalance;
  let investingCash = state.investingCash;
  const ledger = [...state.ledger];
  for (const day of monthStartsBetween(state.day, toDay, state.startDate)) {
    const amount = monthlyInterest(savingsBalance, state.savingsTier);
    if (amount <= 0) continue;
    savingsBalance += amount;
    ledger.push({ kind: "interest", day, amount });
  }
  for (const { policy, exDay, payoutDay } of dividendPayoutsBetween(state.day + 1, toDay)) {
    if (ledger.some((entry) => entry.kind === "dividend" && entry.id === policy.id && entry.day === payoutDay)) {
      continue;
    }
    const quantity = quantityBeforeDay(ledger, policy.id, exDay);
    if (quantity <= 0) continue;
    const gross = dividendGross(policy.id, quantity, policy.dividendPerShareCentavos);
    const { tax, net } = withholdDividendTax(gross);
    if (gross <= 0) continue;
    investingCash += net;
    ledger.push({ kind: "dividend", day: payoutDay, id: policy.id, quantity, gross, tax, net });
  }
  return { ...state, day: toDay, savingsBalance, investingCash, ledger };
}

/** Signed savings flows from transfers into/out of savings (no interest). */
function savingsFlows(ledger: readonly LedgerEntry[]): { day: number; amount: number }[] {
  const flows: { day: number; amount: number }[] = [];
  for (const entry of ledger) {
    if (entry.kind !== "transfer") continue;
    if (entry.to === "savings") flows.push({ day: entry.day, amount: entry.amount });
    if (entry.from === "savings") flows.push({ day: entry.day, amount: -entry.amount });
  }
  return flows;
}

export function savingsUnder(state: SimState, tier: SavingsTier): number {
  const flows = savingsFlows(state.ledger);
  let balance = 0;
  let index = 0;
  for (const monthStart of monthStartsBetween(0, state.day, state.startDate)) {
    while (index < flows.length && (flows[index] as { day: number }).day < monthStart) {
      balance = Math.max(0, balance + (flows[index] as { amount: number }).amount);
      index++;
    }
    balance += monthlyInterest(balance, tier);
  }
  while (index < flows.length) {
    balance = Math.max(0, balance + (flows[index] as { amount: number }).amount);
    index++;
  }
  return balance;
}

export function savingsDelta(state: SimState): number {
  return savingsUnder(state, "hysa") - savingsUnder(state, "traditional");
}

// ---------- State ----------

function snapshot(state: SimState): SimState {
  const point: Snapshot = { day: state.day, netWorth: netWorth(state), deposited: deposited(state) };
  const last = state.history.at(-1);
  const history = last?.day === state.day ? [...state.history.slice(0, -1), point] : [...state.history, point];
  return { ...state, history };
}

export function initState(
  preset: PresetId = DEFAULT_PRESET,
  paydayAmount: number = DEFAULT_PAYDAY,
  mode: Mode = "realistic",
  savingsTier: SavingsTier = DEFAULT_SAVINGS_TIER,
): SimState {
  const payday = clampPayday(paydayAmount);
  return snapshot({
    version: 6,
    mode,
    day: 0,
    startDate: START_DATE,
    paydayAmount: payday,
    savingsTier,
    autoInvest: false,
    savingsAmount: Math.min(DEFAULT_SAVINGS_AMOUNT, payday),
    brokerageAmount: Math.min(DEFAULT_BROKERAGE_AMOUNT, Math.max(0, payday - Math.min(DEFAULT_SAVINGS_AMOUNT, payday))),
    // Preset is remembered for fund mix once Buying Power is funded.
    allocation: presetAllocation(preset, 0),
    bankBalance: 0,
    savingsBalance: 0,
    investingCash: 0,
    fundUnits: emptyFunds(),
    stockShares: emptyShares(),
    lastPaydayDay: null,
    ledger: [],
    history: [],
  });
}

export function currentDate(state: SimState): string {
  return dateForDay(state.day, state.startDate);
}

export function setMode(state: SimState, mode: Mode): SimState {
  return { ...state, mode };
}

export function setPaydayAmount(state: SimState, amount: number): SimState {
  const paydayAmount = clampPayday(amount);
  const split = clampPaydaySplit(paydayAmount, state.savingsAmount, state.brokerageAmount);
  return {
    ...state,
    paydayAmount,
    savingsAmount: split.savings,
    brokerageAmount: split.brokerage,
  };
}

export function setSavingsTier(state: SimState, tier: SavingsTier): SimState {
  return state.savingsTier === tier ? state : { ...state, savingsTier: tier };
}

export function setAutoInvest(state: SimState, autoInvest: boolean): SimState {
  return state.autoInvest === autoInvest ? state : { ...state, autoInvest };
}

export function setAllocation(state: SimState, id: FundId, amount: number): SimState {
  return { ...state, allocation: setFundAmount(state.allocation, id, amount, state.investingCash) };
}

export function applyPreset(state: SimState, preset: PresetId): SimState {
  return { ...state, allocation: presetAllocation(preset, state.investingCash) };
}

/**
 * Payday credits the bank first. With Auto-Invest on, the configured
 * savings/brokerage shares transfer out immediately and are logged.
 */
function deposit(state: SimState): SimState {
  const day = state.day;
  const amount = state.paydayAmount;
  let bankBalance = state.bankBalance + amount;
  let savingsBalance = state.savingsBalance;
  let investingCash = state.investingCash;
  let ledger: LedgerEntry[] = [...state.ledger, { kind: "payday", day, amount }];

  if (state.autoInvest) {
    const split = clampPaydaySplit(amount, state.savingsAmount, state.brokerageAmount);
    if (split.savings > 0) {
      bankBalance -= split.savings;
      savingsBalance += split.savings;
      ledger = [...ledger, { kind: "transfer", day, from: "bank", to: "savings", amount: split.savings }];
    }
    if (split.brokerage > 0) {
      bankBalance -= split.brokerage;
      investingCash += split.brokerage;
      ledger = [...ledger, { kind: "transfer", day, from: "bank", to: "investing", amount: split.brokerage }];
    }
  }

  return snapshot({
    ...state,
    bankBalance,
    savingsBalance,
    investingCash,
    allocation: rescaleAllocation(state.allocation, investingCash),
    ledger,
    lastPaydayDay: day,
  });
}

export function hasUncollectedPayday(state: SimState): boolean {
  return state.mode === "realistic" && isPayday(currentDate(state)) && state.lastPaydayDay !== state.day;
}

export function canCollectPayday(state: SimState): boolean {
  return hasUncollectedPayday(state);
}

export function collectPayday(state: SimState): SimState {
  return canCollectPayday(state) ? deposit(state) : state;
}

export function canAdvance(state: SimState): boolean {
  return state.mode === "realistic" && !hasUncollectedPayday(state);
}

export function nextDay(state: SimState): SimState {
  return canAdvance(state) ? snapshot(advanceTo(state, state.day + 1)) : state;
}

export function nextPaydayDate(state: SimState): string {
  return nextPaydayAfter(currentDate(state));
}

export function skipToPayday(state: SimState): SimState {
  if (!canAdvance(state)) return state;
  return snapshot(advanceTo(state, daysBetween(state.startDate, nextPaydayDate(state))));
}

/** First payday day-index on or after `fromDay`. */
function firstPaydayOnOrAfter(startDate: string, fromDay: number): number {
  const iso = dateForDay(fromDay, startDate);
  if (isPayday(iso)) return fromDay;
  return daysBetween(startDate, nextPaydayAfter(iso));
}

/** Payday day-indices in `[fromDay, toDay]` inclusive. */
export function paydayDaysBetween(startDate: string, fromDay: number, toDay: number): number[] {
  if (toDay < fromDay) return [];
  const days: number[] = [];
  let day = firstPaydayOnOrAfter(startDate, fromDay);
  while (day <= toDay) {
    days.push(day);
    day = daysBetween(startDate, nextPaydayAfter(dateForDay(day, startDate)));
  }
  return days;
}

export function nextDividendPayoutDate(state: SimState): string | null {
  const day = nextDividendPayoutDay(state.day + 1);
  return day === null ? null : dateForDay(day, state.startDate);
}

export function canSkipToDividendPayout(state: SimState): boolean {
  return state.mode === "realistic" && nextDividendPayoutDay(state.day + 1) !== null;
}

/**
 * Jump to the next scheduled dividend payout day, auto-collecting every
 * intervening payday (Auto-Invest split included) so balances and ledger
 * match clicking through one by one. Guarantees at least one payday when
 * the window to the next payout has none.
 */
export function skipToDividendPayout(state: SimState): SimState {
  if (!canSkipToDividendPayout(state)) return state;

  const targetPayout = nextDividendPayoutDay(state.day + 1);
  if (targetPayout === null) return state;

  let next = state;
  let paydaysCollected = 0;

  if (canCollectPayday(next)) {
    next = deposit(next);
    paydaysCollected += 1;
  }

  let paydayTargets = paydayDaysBetween(next.startDate, next.day + 1, targetPayout);
  if (paydayTargets.length === 0 && paydaysCollected === 0) {
    paydayTargets = [firstPaydayOnOrAfter(next.startDate, next.day + 1)];
  }

  for (const payDay of paydayTargets) {
    if (next.day < payDay) next = advanceTo(next, payDay);
    if (isPayday(currentDate(next)) && next.lastPaydayDay !== next.day) {
      next = deposit(next);
      paydaysCollected += 1;
    }
  }

  if (next.day < targetPayout) next = advanceTo(next, targetPayout);

  return snapshot(next);
}

export function quickPayday(state: SimState): SimState {
  if (state.mode !== "quick") return state;
  const day = daysBetween(state.startDate, firstOfNextMonth(currentDate(state)));
  return deposit(advanceTo(state, day));
}

// ---------- Transfers ----------

export function walletBalance(state: SimState, wallet: Wallet): number {
  if (wallet === "bank") return state.bankBalance;
  if (wallet === "savings") return state.savingsBalance;
  return state.investingCash;
}

function applyWalletDelta(state: SimState, wallet: Wallet, delta: number): Pick<SimState, "bankBalance" | "savingsBalance" | "investingCash"> {
  if (wallet === "bank") return { bankBalance: state.bankBalance + delta, savingsBalance: state.savingsBalance, investingCash: state.investingCash };
  if (wallet === "savings") return { bankBalance: state.bankBalance, savingsBalance: state.savingsBalance + delta, investingCash: state.investingCash };
  return { bankBalance: state.bankBalance, savingsBalance: state.savingsBalance, investingCash: state.investingCash + delta };
}

export function transferError(state: SimState, from: Wallet, to: Wallet, amount: number): string | null {
  if (!isWallet(from) || !isWallet(to)) return "Unknown wallet.";
  if (!canTransfer(from, to)) return "Move money through your bank account.";
  if (!Number.isSafeInteger(amount) || amount < 1) return "Enter an amount of at least ₱0.01.";
  if (amount > walletBalance(state, from)) {
    if (from === "bank") return "Not enough in your bank account.";
    if (from === "savings") return "Not enough in savings.";
    return "Not enough investing cash.";
  }
  return null;
}

export function transfer(state: SimState, from: Wallet, to: Wallet, amount: number): SimState {
  if (transferError(state, from, to, amount) !== null) return state;
  const afterDebit = { ...state, ...applyWalletDelta(state, from, -amount) };
  const wallets = applyWalletDelta(afterDebit, to, amount);
  return snapshot({
    ...state,
    ...wallets,
    allocation: rescaleAllocation(state.allocation, wallets.investingCash),
    ledger: [...state.ledger, { kind: "transfer", day: state.day, from, to, amount }],
  });
}

// ---------- Stock and REIT trading ----------

export type TradeSide = "buy" | "sell";

export function isValidShareCount(shares: number): boolean {
  return Number.isSafeInteger(shares) && shares >= 1;
}

export function tradeError(state: SimState, ticker: string, shares: number, side: TradeSide): string | null {
  if (!isTicker(ticker)) return "Unknown stock.";
  if (!isValidShareCount(shares)) return "Enter a whole number of shares, starting at 1.";
  const total = shares * priceOn(ticker, state.day);
  if (!Number.isSafeInteger(total)) return "That order is too large.";
  if (side === "buy" && total > state.investingCash) {
    return state.bankBalance > 0
      ? "Not enough Buying Power. Transfer from your Bank Account in the Sandbox first."
      : "Not enough investing cash for this order.";
  }
  if (side === "sell" && shares > state.stockShares[ticker]) return "You do not own that many shares.";
  return null;
}

function trade(state: SimState, ticker: string, shares: number, side: TradeSide): SimState {
  if (tradeError(state, ticker, shares, side) !== null || !isTicker(ticker)) return state;
  const price = priceOn(ticker, state.day);
  const total = shares * price;
  const sign = side === "buy" ? 1 : -1;
  const investingCash = state.investingCash - sign * total;
  return snapshot({
    ...state,
    investingCash,
    allocation: rescaleAllocation(state.allocation, investingCash),
    stockShares: { ...state.stockShares, [ticker]: state.stockShares[ticker] + sign * shares },
    ledger: [...state.ledger, { kind: side, day: state.day, ticker, shares, price }],
  });
}

export function buy(state: SimState, ticker: string, shares: number): SimState {
  return trade(state, ticker, shares, "buy");
}

export function sell(state: SimState, ticker: string, shares: number): SimState {
  return trade(state, ticker, shares, "sell");
}

// ---------- Fund trading ----------

export type FundOrder = number | "all";

function unitsToSell(state: SimState, id: FundId, order: FundOrder): number | null {
  const held = state.fundUnits[id];
  if (order === "all") return held > 0 ? held : null;
  const units = unitsFor(order, priceOn(id, state.day));
  return units > 0 && units <= held ? units : null;
}

export function fundTradeError(state: SimState, id: string, order: FundOrder, side: TradeSide): string | null {
  if (!isFundId(id)) return "Unknown fund.";
  if (order === "all") {
    if (side === "buy") return "Enter an amount to buy.";
    return state.fundUnits[id] > 0 ? null : "You do not hold this fund.";
  }
  if (!Number.isSafeInteger(order) || order < MIN_FUND_ORDER) return "Enter an amount of at least ₱1.00.";
  if (side === "buy") {
    if (order > state.investingCash) {
      return state.bankBalance > 0
        ? "Not enough Buying Power. Transfer from your Bank Account in the Sandbox first."
        : "Not enough investing cash for this order.";
    }
    return unitsFor(order, priceOn(id, state.day)) > 0 ? null : "That amount is too small for one unit fraction.";
  }
  return unitsToSell(state, id, order) === null ? "You do not hold that much of this fund." : null;
}

export function buyFund(state: SimState, id: string, amount: number): SimState {
  if (fundTradeError(state, id, amount, "buy") !== null || !isFundId(id)) return state;
  const units = unitsFor(amount, priceOn(id, state.day));
  const investingCash = state.investingCash - amount;
  return snapshot({
    ...state,
    investingCash,
    allocation: rescaleAllocation(state.allocation, investingCash),
    fundUnits: { ...state.fundUnits, [id]: state.fundUnits[id] + units },
    ledger: [...state.ledger, { kind: "fund", day: state.day, id, amount, units }],
  });
}

export function sellFund(state: SimState, id: string, order: FundOrder): SimState {
  if (fundTradeError(state, id, order, "sell") !== null || !isFundId(id)) return state;
  const units = unitsToSell(state, id, order);
  if (units === null) return state;
  const amount = unitValue(units, priceOn(id, state.day));
  const investingCash = state.investingCash + amount;
  return snapshot({
    ...state,
    investingCash,
    fundUnits: { ...state.fundUnits, [id]: state.fundUnits[id] - units },
    ledger: [...state.ledger, { kind: "fund-sell", day: state.day, id, amount, units }],
  });
}

// ---------- Values ----------

export function isReit(ticker: Ticker): boolean {
  return STOCKS[ticker].sector === "REIT";
}

export function fundValue(state: SimState, id: FundId, day: number = state.day): number {
  return unitValue(state.fundUnits[id], priceOn(id, day));
}

export function stockValue(state: SimState, ticker: Ticker, day: number = state.day): number {
  return state.stockShares[ticker] * priceOn(ticker, day);
}

export function fundsTotal(state: SimState): number {
  return FUND_IDS.reduce((total, id) => total + fundValue(state, id), 0);
}

export function stocksTotal(state: SimState): number {
  return TICKERS.reduce((total, ticker) => total + stockValue(state, ticker), 0);
}

export function invested(state: SimState): number {
  return fundsTotal(state) + stocksTotal(state);
}

export function netWorth(state: SimState): number {
  return state.bankBalance + state.savingsBalance + state.investingCash + invested(state);
}

export function deposited(state: SimState): number {
  return state.ledger.reduce((total, entry) => (entry.kind === "payday" ? total + entry.amount : total), 0);
}

export function paydaysCollected(state: SimState): number {
  return state.ledger.filter((entry) => entry.kind === "payday").length;
}

export function interestEarned(state: SimState): number {
  return state.ledger.reduce((total, entry) => (entry.kind === "interest" ? total + entry.amount : total), 0);
}

/** Cumulative cash dividends credited to Brokerage, net of 10% final tax. */
export function dividendsEarned(state: SimState): number {
  return state.ledger.reduce((total, entry) => (entry.kind === "dividend" ? total + entry.net : total), 0);
}

export type HoldingKind = "fund" | "stock" | "reit";

export interface Holding {
  id: FundId | Ticker;
  kind: HoldingKind;
  name: string;
  quantity: number;
  value: number;
  cost: number;
  gain: number;
}

function proportionalCost(cost: number, removed: number, held: number): number {
  if (held === 0) return 0;
  return Number((BigInt(cost) * BigInt(removed) + BigInt(held) / 2n) / BigInt(held));
}

export function costBasis(ledger: readonly LedgerEntry[]): Record<FundId | Ticker, number> {
  const cost = { ...emptyFunds(), ...emptyShares() } as Record<FundId | Ticker, number>;
  const shares = emptyShares();
  const units = emptyFunds();
  for (const entry of ledger) {
    if (entry.kind === "fund") {
      cost[entry.id] += entry.amount;
      units[entry.id] += entry.units;
    }
    if (entry.kind === "fund-sell") {
      cost[entry.id] -= proportionalCost(cost[entry.id], entry.units, units[entry.id]);
      units[entry.id] -= entry.units;
    }
    if (entry.kind === "buy") {
      cost[entry.ticker] += entry.shares * entry.price;
      shares[entry.ticker] += entry.shares;
    }
    if (entry.kind === "sell") {
      cost[entry.ticker] -= proportionalCost(cost[entry.ticker], entry.shares, shares[entry.ticker]);
      shares[entry.ticker] -= entry.shares;
    }
  }
  return cost;
}

export function holdings(state: SimState): Holding[] {
  const cost = costBasis(state.ledger);
  const funds: Holding[] = FUND_IDS.filter((id) => state.fundUnits[id] > 0).map((id) => {
    const value = fundValue(state, id);
    return { id, kind: "fund", name: FUNDS[id].name, quantity: state.fundUnits[id], value, cost: cost[id], gain: value - cost[id] };
  });
  const stocks: Holding[] = TICKERS.filter((ticker) => state.stockShares[ticker] > 0).map((ticker) => {
    const value = stockValue(state, ticker);
    return {
      id: ticker,
      kind: isReit(ticker) ? "reit" : "stock",
      name: STOCKS[ticker].name,
      quantity: state.stockShares[ticker],
      value,
      cost: cost[ticker],
      gain: value - cost[ticker],
    };
  });
  return [...funds, ...stocks];
}

export interface Recap {
  days: number;
  date: string;
  paydays: number;
  deposited: number;
  bankBalance: number;
  savingsBalance: number;
  investingCash: number;
  invested: number;
  netWorth: number;
  gain: number;
  gainPct: number;
  savingsTier: SavingsTier;
  savingsDelta: number;
  /** Net cash dividends (after 10% PH final tax) credited to Brokerage. */
  dividendsEarned: number;
  best: { id: FundId | Ticker; name: string; gainPct: number } | null;
}

export function buildRecap(state: SimState): Recap {
  const total = deposited(state);
  const worth = netWorth(state);
  const gain = worth - total;
  let best: Recap["best"] = null;
  for (const holding of holdings(state)) {
    if (holding.cost <= 0) continue;
    const pct = (holding.gain / holding.cost) * 100;
    if (best === null || pct > best.gainPct) best = { id: holding.id, name: holding.name, gainPct: pct };
  }
  return {
    days: state.day,
    date: currentDate(state),
    paydays: paydaysCollected(state),
    deposited: total,
    bankBalance: state.bankBalance,
    savingsBalance: state.savingsBalance,
    investingCash: state.investingCash,
    invested: invested(state),
    netWorth: worth,
    gain,
    gainPct: total === 0 ? 0 : (gain / total) * 100,
    savingsTier: state.savingsTier,
    savingsDelta: savingsDelta(state),
    dividendsEarned: dividendsEarned(state),
    best,
  };
}

export interface ValuePoint {
  day: number;
  bank: number;
  savings: number;
  investingCash: number;
  deposited: number;
  stocks: number;
  invested: number;
  total: number;
  "safe-saver": number;
  "dividend-builder": number;
  "growth-index": number;
}

function applyTransferBalances(
  bank: number,
  savings: number,
  cash: number,
  from: Wallet,
  to: Wallet,
  amount: number,
): { bank: number; savings: number; cash: number } {
  const next = { bank, savings, cash };
  if (from === "bank") next.bank -= amount;
  if (from === "savings") next.savings -= amount;
  if (from === "investing") next.cash -= amount;
  if (to === "bank") next.bank += amount;
  if (to === "savings") next.savings += amount;
  if (to === "investing") next.cash += amount;
  return next;
}

export function valueSeries(state: SimState, fromDay = 0, toDay = state.day): ValuePoint[] {
  const points: ValuePoint[] = [];
  const units = emptyFunds();
  const shares = emptyShares();
  let bank = 0;
  let savings = 0;
  let cash = 0;
  let paid = 0;
  let cursor = 0;
  const ledger = state.ledger;

  for (let day = 0; day <= toDay; day++) {
    while (cursor < ledger.length && (ledger[cursor] as LedgerEntry).day === day) {
      const entry = ledger[cursor] as LedgerEntry;
      switch (entry.kind) {
        case "payday":
          bank += entry.amount;
          paid += entry.amount;
          break;
        case "interest":
          savings += entry.amount;
          break;
        case "dividend":
          cash += entry.net;
          break;
        case "transfer": {
          const next = applyTransferBalances(bank, savings, cash, entry.from, entry.to, entry.amount);
          bank = next.bank;
          savings = next.savings;
          cash = next.cash;
          break;
        }
        case "fund":
          cash -= entry.amount;
          units[entry.id] += entry.units;
          break;
        case "fund-sell":
          cash += entry.amount;
          units[entry.id] -= entry.units;
          break;
        case "buy":
        case "sell": {
          const sign = entry.kind === "buy" ? 1 : -1;
          cash -= sign * entry.shares * entry.price;
          shares[entry.ticker] += sign * entry.shares;
          break;
        }
      }
      cursor++;
    }
    if (day < fromDay) continue;

    const safe = unitValue(units["safe-saver"], priceOn("safe-saver", day));
    const dividend = unitValue(units["dividend-builder"], priceOn("dividend-builder", day));
    const growth = unitValue(units["growth-index"], priceOn("growth-index", day));
    let stocks = 0;
    for (const ticker of TICKERS) if (shares[ticker] > 0) stocks += shares[ticker] * priceOn(ticker, day);
    const investedValue = safe + dividend + growth + stocks;
    points.push({
      day,
      bank,
      savings,
      investingCash: cash,
      deposited: paid,
      stocks,
      invested: investedValue,
      "safe-saver": safe,
      "dividend-builder": dividend,
      "growth-index": growth,
      total: bank + savings + cash + investedValue,
    });
  }
  return points;
}

// ---------- Validation ----------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function isFundAmounts(value: unknown): value is FundAmounts {
  return isRecord(value) && FUND_IDS.every((id) => isCount(value[id]));
}

function isShareCounts(value: unknown): value is ShareCounts {
  return (
    isRecord(value) &&
    Object.keys(value).every(isTicker) &&
    TICKERS.every((ticker) => isCount(value[ticker]))
  );
}

function isLedgerEntry(value: unknown): value is LedgerEntry {
  if (!isRecord(value) || !isCount(value.day)) return false;
  switch (value.kind) {
    case "payday":
      return isCount(value.amount);
    case "interest":
      return isCount(value.amount);
    case "transfer":
      return (
        isWallet(value.from) &&
        isWallet(value.to) &&
        canTransfer(value.from, value.to) &&
        isCount(value.amount) &&
        (value.amount as number) >= 1
      );
    case "fund":
    case "fund-sell":
      return isFundId(value.id) && isCount(value.amount) && isCount(value.units);
    case "buy":
    case "sell":
      return isTicker(value.ticker) && isValidShareCount(value.shares as number) && isCount(value.price);
    case "dividend":
      return (
        isDividendId(value.id) &&
        isCount(value.quantity) &&
        (value.quantity as number) >= 1 &&
        isCount(value.gross) &&
        isCount(value.tax) &&
        isCount(value.net) &&
        (value.net as number) === (value.gross as number) - (value.tax as number) &&
        (value.tax as number) === Math.floor(((value.gross as number) * DIVIDEND_TAX_BPS) / 10_000)
      );
    default:
      return false;
  }
}

function isSnapshot(value: unknown): value is Snapshot {
  return isRecord(value) && isCount(value.day) && Number.isSafeInteger(value.netWorth) && isCount(value.deposited);
}

export function isSimState(value: unknown): value is SimState {
  if (!isRecord(value)) return false;
  const paydayOk =
    isCount(value.paydayAmount) && (value.paydayAmount as number) >= MIN_PAYDAY && (value.paydayAmount as number) <= MAX_PAYDAY;
  const splitOk =
    isCount(value.savingsAmount) &&
    isCount(value.brokerageAmount) &&
    (value.savingsAmount as number) + (value.brokerageAmount as number) <= (value.paydayAmount as number);
  return (
    value.version === 6 &&
    (value.mode === "realistic" || value.mode === "quick") &&
    isCount(value.day) &&
    value.startDate === START_DATE &&
    paydayOk &&
    isSavingsTier(value.savingsTier) &&
    typeof value.autoInvest === "boolean" &&
    splitOk &&
    isFundAmounts(value.allocation) &&
    isCount(value.bankBalance) &&
    isCount(value.savingsBalance) &&
    isCount(value.investingCash) &&
    sum(value.allocation) <= (value.investingCash as number) &&
    isFundAmounts(value.fundUnits) &&
    isShareCounts(value.stockShares) &&
    (value.lastPaydayDay === null || (isCount(value.lastPaydayDay) && value.lastPaydayDay <= (value.day as number))) &&
    Array.isArray(value.ledger) &&
    value.ledger.every(isLedgerEntry) &&
    Array.isArray(value.history) &&
    value.history.every(isSnapshot)
  );
}
