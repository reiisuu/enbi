import { Landmark, PiggyBank, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { formatPeso } from "../lib/format.ts";
import { paydaySplit, type SimState } from "../lib/simulate.ts";
import { WALLET_META, walletCopy } from "../lib/wallets.ts";
import PesoInput from "./PesoInput.tsx";

interface Props {
  state: SimState;
  onAutoInvest: (on: boolean) => void;
  onSavingsAmount: (centavos: number) => void;
  onBrokerageAmount: (centavos: number) => void;
}

function AmountSlider({
  id,
  label,
  value,
  /** Full payday track — keeps the other thumb from shifting when this one moves. */
  trackMax,
  /** Hard cap for this wallet (payday − the other amount). */
  limit,
  accent,
  ink,
  onChange,
  icon,
}: {
  id: string;
  label: string;
  value: number;
  trackMax: number;
  limit: number;
  accent: string;
  ink: string;
  onChange: (centavos: number) => void;
  icon: ReactNode;
}) {
  const track = Math.max(trackMax, 0);
  const hardCap = Math.max(0, Math.min(limit, track));

  function commit(raw: number) {
    onChange(Math.min(Math.max(0, raw), hardCap));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="inline-flex items-center gap-1.5 text-sm font-medium">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
          {icon}
          {label}
        </label>
        <PesoInput id={`${id}-amount`} label={`${label} Amount`} value={value} onCommit={commit} className="w-36" />
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={track}
        step={100}
        value={Math.min(value, track)}
        onChange={(event) => commit(Number(event.target.value))}
        className="mt-2 w-full accent-brand-600"
        style={{ accentColor: ink }}
      />
      <p className="mt-1 text-xs tabular-nums text-ink-muted">Stops at {formatPeso(hardCap)} — won’t change the other slider</p>
    </div>
  );
}

export default function AllocationPanel({ state, onAutoInvest, onSavingsAmount, onBrokerageAmount }: Props) {
  const enabled = state.autoInvest;
  const split = paydaySplit(state);
  const payday = state.paydayAmount;
  const savingsLimit = Math.max(0, payday - state.brokerageAmount);
  const brokerageLimit = Math.max(0, payday - state.savingsAmount);

  return (
    <section id="allocation" aria-labelledby="allocation-heading" className="card flex h-full scroll-mt-24 flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="allocation-heading" className="text-lg font-semibold tracking-tight sm:text-xl">
            Auto-Invest
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {enabled
              ? "Set peso amounts independently. Bank keeps whatever is left."
              : "Off: every payday stays in your Bank Account until you transfer."}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm font-semibold">
          <input
            type="checkbox"
            role="switch"
            checked={enabled}
            onChange={(event) => onAutoInvest(event.target.checked)}
            className="size-4 accent-brand-600"
          />
          {enabled ? "On" : "Off"}
        </label>
      </div>

      <p className="mt-4 rounded-2xl bg-surface-2 px-3 py-2 text-sm tabular-nums text-ink-muted" aria-live="polite">
        <span className="font-semibold text-ink">Per payday {formatPeso(payday)}:</span>{" "}
        <span style={{ color: "var(--wallet-bank-ink)" }}>Bank {formatPeso(split.bank)}</span>
        {" · "}
        <span style={{ color: "var(--wallet-savings-ink)" }}>Savings {formatPeso(split.savings)}</span>
        {" · "}
        <span style={{ color: "var(--wallet-brokerage-ink)" }}>Brokerage {formatPeso(split.brokerage)}</span>
      </p>

      <fieldset disabled={!enabled} className={`mt-5 min-h-[16rem] space-y-5 transition-opacity ${enabled ? "" : "opacity-50"}`}>
        <legend className="sr-only">Payday Split Amounts</legend>

        <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: WALLET_META.bank.accent }} aria-hidden="true" />
              <Landmark className="size-3.5" aria-hidden="true" />
              {WALLET_META.bank.label}
            </span>
            <span className="font-semibold tabular-nums" style={{ color: "var(--wallet-bank-ink)" }}>
              {formatPeso(split.bank)}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">Unallocated remainder — read-only. Stays in bank on payday.</p>
        </div>

        <AmountSlider
          id="split-savings"
          label={walletCopy("savings", state.savingsTier).label}
          value={state.savingsAmount}
          trackMax={payday}
          limit={savingsLimit}
          accent={WALLET_META.savings.accent}
          ink="var(--wallet-savings-ink)"
          onChange={onSavingsAmount}
          icon={<PiggyBank className="size-3.5" aria-hidden="true" />}
        />

        <AmountSlider
          id="split-brokerage"
          label={WALLET_META.brokerage.short}
          value={state.brokerageAmount}
          trackMax={payday}
          limit={brokerageLimit}
          accent={WALLET_META.brokerage.accent}
          ink="var(--wallet-brokerage-ink)"
          onChange={onBrokerageAmount}
          icon={<Wallet className="size-3.5" aria-hidden="true" />}
        />
      </fieldset>
    </section>
  );
}
