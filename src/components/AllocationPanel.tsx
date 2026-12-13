import { Landmark, PiggyBank, Wallet } from "lucide-react";
import { formatPeso } from "../lib/format.ts";
import { bankPct, splitPayday, type SimState } from "../lib/simulate.ts";
import { WALLET_META } from "../lib/wallets.ts";

interface Props {
  state: SimState;
  onAutoInvest: (on: boolean) => void;
  onSavingsPct: (pct: number) => void;
  onBrokeragePct: (pct: number) => void;
}

function PctSlider({
  id,
  label,
  value,
  max,
  accent,
  ink,
  pesos,
  onChange,
  icon,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  accent: string;
  ink: string;
  pesos: number;
  onChange: (pct: number) => void;
  icon: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="inline-flex items-center gap-1.5 text-sm font-medium">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: accent }} aria-hidden="true" />
          {icon}
          {label}
        </label>
        <span className="text-sm font-semibold tabular-nums" style={{ color: ink }}>
          {value}% · {formatPeso(pesos)}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={Math.max(max, 0)}
        step={1}
        value={Math.min(value, max)}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 w-full accent-brand-600"
      />
    </div>
  );
}

export default function AllocationPanel({ state, onAutoInvest, onSavingsPct, onBrokeragePct }: Props) {
  const enabled = state.autoInvest;
  const bankShare = bankPct(state.savingsPct, state.brokeragePct);
  const preview = splitPayday(state.paydayAmount, state.savingsPct, state.brokeragePct);

  return (
    <section id="allocation" aria-labelledby="allocation-heading" className="card flex h-full scroll-mt-24 flex-col p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="allocation-heading" className="text-lg font-semibold tracking-tight sm:text-xl">
            Auto-Invest
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            {enabled
              ? "Each payday splits automatically across Bank, Savings, and Brokerage."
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
        <span className="font-semibold text-ink">Per payday {formatPeso(state.paydayAmount)}:</span>{" "}
        <span style={{ color: "var(--wallet-bank-ink)" }}>Bank {formatPeso(preview.bank)}</span>
        {" · "}
        <span style={{ color: "var(--wallet-savings-ink)" }}>Savings {formatPeso(preview.savings)}</span>
        {" · "}
        <span style={{ color: "var(--wallet-brokerage-ink)" }}>Brokerage {formatPeso(preview.brokerage)}</span>
      </p>

      <fieldset disabled={!enabled} className={`mt-5 min-h-[16rem] space-y-5 transition-opacity ${enabled ? "" : "opacity-50"}`}>
        <legend className="sr-only">Payday Split Percentages</legend>

        <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: WALLET_META.bank.accent }} aria-hidden="true" />
              <Landmark className="size-3.5" aria-hidden="true" />
              {WALLET_META.bank.label}
            </span>
            <span className="font-semibold tabular-nums" style={{ color: "var(--wallet-bank-ink)" }}>
              {bankShare}% · {formatPeso(preview.bank)}
            </span>
          </div>
          <p className="mt-1 text-xs text-ink-muted">Remainder after Savings and Brokerage (always makes 100%).</p>
        </div>

        <PctSlider
          id="split-savings"
          label={WALLET_META.savings.label}
          value={state.savingsPct}
          max={100 - state.brokeragePct}
          accent={WALLET_META.savings.accent}
          ink="var(--wallet-savings-ink)"
          pesos={preview.savings}
          onChange={onSavingsPct}
          icon={<PiggyBank className="size-3.5" aria-hidden="true" />}
        />

        <PctSlider
          id="split-brokerage"
          label={WALLET_META.brokerage.short}
          value={state.brokeragePct}
          max={100 - state.savingsPct}
          accent={WALLET_META.brokerage.accent}
          ink="var(--wallet-brokerage-ink)"
          pesos={preview.brokerage}
          onChange={onBrokeragePct}
          icon={<Wallet className="size-3.5" aria-hidden="true" />}
        />
      </fieldset>
    </section>
  );
}
