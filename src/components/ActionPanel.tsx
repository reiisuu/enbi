import { useState, type FormEvent } from "react";
import { ArrowLeftRight, CircleHelp, HandCoins, Landmark, Zap } from "lucide-react";
import { formatRate, SAVINGS_SOURCES, SAVINGS_TIER_IDS, SAVINGS_TIERS, type SavingsTier } from "../data/savings.ts";
import { formatLongDate, formatShortDate, isPayday } from "../lib/calendar.ts";
import { formatPeso, parsePesoInput } from "../lib/format.ts";
import {
  canAdvance,
  canCollectPayday,
  canSkipToDividendPayout,
  canTransfer,
  currentDate,
  nextDividendPayoutDate,
  nextPaydayDate,
  transferError,
  walletBalance,
  type Mode,
  type SimState,
  type Wallet,
} from "../lib/simulate.ts";
import { WALLET_FROM_KIND, WALLET_META, walletCopy, walletLabel, walletShort } from "../lib/wallets.ts";

interface Props {
  state: SimState;
  onNextDay: () => void;
  onSkip: () => void;
  onSkipToDividend: () => void;
  onCollect: () => void;
  onQuick: () => void;
  onMode: (mode: Mode) => void;
  onPayday: (centavos: number) => void;
  onTransfer: (from: Wallet, to: Wallet, centavos: number) => void;
  onTier: (tier: SavingsTier) => void;
}

const ROUTES: readonly { from: Wallet; to: Wallet }[] = [
  { from: "bank", to: "savings" },
  { from: "bank", to: "investing" },
  { from: "savings", to: "bank" },
  { from: "investing", to: "bank" },
];

const QUICK_PCTS = [
  { pct: 25, label: "25%" },
  { pct: 50, label: "50%" },
  { pct: 100, label: "Max" },
] as const;
const PAYDAY_PRESETS = [50_000, 100_000, 250_000, 500_000] as const;

function Dot({ wallet }: { wallet: Wallet }) {
  const tone = WALLET_FROM_KIND[wallet];
  return <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: WALLET_META[tone].accent }} aria-hidden="true" />;
}

export default function ActionPanel({
  state,
  onNextDay,
  onSkip,
  onSkipToDividend,
  onCollect,
  onQuick,
  onMode,
  onPayday,
  onTransfer,
  onTier,
}: Props) {
  const [from, setFrom] = useState<Wallet>("bank");
  const [to, setTo] = useState<Wallet>("savings");
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");

  const today = currentDate(state);
  const collectable = canCollectPayday(state);
  const advanceable = canAdvance(state);
  const canSkipDividend = canSkipToDividendPayout(state);
  const nextPayday = nextPaydayDate(state);
  const nextDividend = nextDividendPayoutDate(state);
  const available = walletBalance(state, from);
  const amount = parsePesoInput(text);
  const routeOk = canTransfer(from, to);
  const error =
    text.trim() === ""
      ? null
      : !routeOk
        ? "Move money through your bank account."
        : amount === null
          ? "Enter a peso amount."
          : transferError(state, from, to, amount);

  function selectRoute(nextFrom: Wallet, nextTo: Wallet) {
    setFrom(nextFrom);
    setTo(nextTo);
    setMessage("");
  }

  function swap() {
    if (!canTransfer(to, from)) return;
    setFrom(to);
    setTo(from);
    setMessage("");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (amount === null || error !== null) return;
    onTransfer(from, to, amount);
    setMessage(`Transferred ${formatPeso(amount)} to ${walletLabel(to, state.savingsTier)}.`);
    setText("");
  }

  function quick(pct: number) {
    const cents = Math.floor((available * pct) / 100);
    if (cents < 1 || !routeOk) {
      setMessage(routeOk ? "Nothing to move." : "Pick a valid From → To route.");
      return;
    }
    onTransfer(from, to, cents);
    setMessage(`Transferred ${formatPeso(cents)} to ${walletLabel(to, state.savingsTier)}.`);
    setText("");
  }

  const actionLabel =
    amount !== null && amount > 0 && routeOk
      ? `Transfer ${formatPeso(amount)} to ${walletShort(to, state.savingsTier)}`
      : "Transfer";

  return (
    <section id="payday-actions" aria-labelledby="actions-heading" className="card space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="actions-heading" className="text-lg font-semibold tracking-tight sm:text-xl">
            Payday &amp; Cash
          </h2>
          <p className="mt-1 text-sm leading-relaxed tabular-nums text-ink-muted">{formatLongDate(today)}</p>
        </div>
        <div role="radiogroup" aria-label="Mode" className="inline-flex rounded-full border border-line bg-surface-2 p-0.5">
          {(["realistic", "quick"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={state.mode === mode}
              onClick={() => onMode(mode)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold capitalize ${
                state.mode === mode ? "bg-surface text-brand-ink shadow-sm" : "text-ink-muted hover:text-ink"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {state.mode === "realistic" ? (
        <div className="flex flex-col gap-2">
          <button type="button" className="btn-primary w-full py-3" onClick={onCollect} disabled={!collectable}>
            <HandCoins className="size-5" aria-hidden="true" />
            {collectable ? `Receive ${formatPeso(state.paydayAmount)}` : `Next: ${formatShortDate(nextPayday)}`}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary py-2 text-sm" onClick={onNextDay} disabled={!advanceable}>
              Next Day
            </button>
            <button type="button" className="btn-secondary py-2 text-sm" onClick={onSkip} disabled={!advanceable}>
              Skip Ahead
            </button>
          </div>
          <button
            type="button"
            className="btn-secondary w-full py-2.5 text-sm"
            onClick={onSkipToDividend}
            disabled={!canSkipDividend}
          >
            <Landmark className="size-4" aria-hidden="true" />
            {nextDividend
              ? `Skip to Dividend Payout (${formatShortDate(nextDividend)})`
              : "Skip to Dividend Payout"}
          </button>
          <p className="min-h-5 text-xs text-ink-muted" aria-live="polite">
            {isPayday(today) && collectable
              ? "Collect before advancing — or skip to dividend to auto-collect paydays."
              : "\u00a0"}
          </p>
        </div>
      ) : (
        <button type="button" className="btn-primary w-full py-3" onClick={onQuick}>
          <Zap className="size-5" aria-hidden="true" />
          Receive Payday (+1 mo)
        </button>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Payday Amount">
        {PAYDAY_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={state.paydayAmount === preset}
            onClick={() => onPayday(preset)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums ${
              state.paydayAmount === preset
                ? "border-primary bg-primary text-on-primary"
                : "border-line text-ink-muted hover:border-brand-500 hover:text-ink"
            }`}
          >
            {formatPeso(preset)}
          </button>
        ))}
      </div>

      <div className="border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Transfer Money</h3>
          <button
            type="button"
            className="inline-flex size-7 items-center justify-center rounded-full border border-line text-ink-muted hover:text-ink"
            aria-label="Savings rate notes"
            title={`Interest after 20% final tax. Sources: ${SAVINGS_SOURCES.rates.label}; ${SAVINGS_SOURCES.tax.label}`}
          >
            <CircleHelp className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div role="radiogroup" aria-label="Savings Tier" className="mt-2 grid grid-cols-2 gap-2">
          {SAVINGS_TIER_IDS.map((id) => {
            const item = SAVINGS_TIERS[id];
            const active = state.savingsTier === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onTier(id)}
                className={`min-w-0 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${
                  active ? "border-primary bg-brand-soft text-brand-ink" : "border-line text-ink-muted hover:text-ink"
                }`}
              >
                <span className="block break-words">{walletShort("savings", id)}</span>
                <span className="mt-0.5 block text-xs font-medium tabular-nums opacity-90">{formatRate(item.rateBps)}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={submit} className="mt-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-xs font-semibold text-ink-muted">From</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                <Dot wallet={from} />
                {walletLabel(from, state.savingsTier)}
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-ink-muted">{formatPeso(walletBalance(state, from))}</p>
            </div>
            <button
              type="button"
              onClick={swap}
              disabled={!canTransfer(to, from)}
              className="btn-secondary mx-auto size-10 shrink-0 rounded-full p-0"
              aria-label="Swap from and to"
              title="Swap"
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
            </button>
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-xs font-semibold text-ink-muted">To</p>
              <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
                <Dot wallet={to} />
                {walletLabel(to, state.savingsTier)}
              </p>
              <p className="mt-0.5 text-xs tabular-nums text-ink-muted">{formatPeso(walletBalance(state, to))}</p>
            </div>
          </div>

          <div role="radiogroup" aria-label="Transfer Route" className="grid gap-1.5">
            {ROUTES.map((item) => {
              const active = from === item.from && to === item.to;
              return (
                <button
                  key={`${item.from}-${item.to}`}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => selectRoute(item.from, item.to)}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${
                    active ? "border-primary bg-surface shadow-sm" : "border-line text-ink-muted hover:text-ink"
                  }`}
                >
                  <Dot wallet={item.from} />
                  <span style={{ color: active ? walletCopy(WALLET_FROM_KIND[item.from], state.savingsTier).ink : undefined }}>
                    {walletShort(item.from, state.savingsTier)}
                  </span>
                  <span aria-hidden="true">→</span>
                  <Dot wallet={item.to} />
                  <span style={{ color: active ? walletCopy(WALLET_FROM_KIND[item.to], state.savingsTier).ink : undefined }}>
                    {walletShort(item.to, state.savingsTier)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick Amounts">
            {QUICK_PCTS.map((item) => (
              <button
                key={item.pct}
                type="button"
                onClick={() => quick(item.pct)}
                disabled={available < 1 || !routeOk}
                className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold tabular-nums text-ink-muted hover:border-brand-500 hover:text-ink disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-muted">
              ₱
            </span>
            <input
              id="transfer-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              aria-label="Transfer amount"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setMessage("");
              }}
              className="field pl-7 text-right"
            />
          </div>
          <button type="submit" disabled={amount === null || error !== null} className="btn-primary w-full py-2.5 text-sm">
            {actionLabel}
          </button>
          <p role="status" className="min-h-5 text-xs text-ink-muted">
            {error ?? (message || "\u00a0")}
          </p>
        </form>
      </div>
    </section>
  );
}
