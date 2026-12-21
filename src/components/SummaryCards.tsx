import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Landmark, PiggyBank, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { formatPeso, formatSignedPct, formatSignedPeso } from "../lib/format.ts";
import { holdings, invested, savingsDelta, type SimState } from "../lib/simulate.ts";
import { walletCopy, type WalletTone } from "../lib/wallets.ts";
import type { SavingsTier } from "../data/savings.ts";

interface Props {
  state: SimState;
  onPayday: () => void;
}

function WalletCard({
  tone,
  savingsTier,
  icon: Icon,
  value,
  meta,
  action,
}: {
  tone: WalletTone;
  savingsTier: SavingsTier;
  icon: LucideIcon;
  value: string;
  meta: ReactNode;
  action?: ReactNode;
}) {
  const colors = walletCopy(tone, savingsTier);
  return (
    <div className="card relative overflow-hidden p-4 sm:p-5">
      <dt className="flex min-w-0 items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
        <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors.accent }} aria-hidden="true" />
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 text-ink">{colors.label}</span>
        </span>
        {action}
      </dt>
      <dd className="mt-2 text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</dd>
      <dd className="mt-1 text-xs leading-relaxed text-ink-muted">{meta}</dd>
    </div>
  );
}

export default function SummaryCards({ state, onPayday }: Props) {
  const value = invested(state);
  const cost = holdings(state).reduce((total, row) => total + row.cost, 0);
  const gain = value - cost;
  const gainPct = cost === 0 ? 0 : (gain / cost) * 100;
  const delta = savingsDelta(state);
  const savingsShown = state.savingsTier === "traditional" ? (delta === 0 ? 0 : -delta) : delta;
  const savingsSuffix = state.savingsTier === "traditional" ? "vs. HYSA" : "vs. Traditional Bank";

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <WalletCard
        tone="invested"
        savingsTier={state.savingsTier}
        icon={TrendingUp}
        value={formatPeso(value)}
        meta={
          <span className={`font-semibold tabular-nums ${gain >= 0 ? "text-positive" : "text-negative"}`}>
            {formatSignedPeso(gain)} · {formatSignedPct(gainPct)}
          </span>
        }
      />
      <WalletCard
        tone="brokerage"
        savingsTier={state.savingsTier}
        icon={Wallet}
        value={formatPeso(state.investingCash)}
        meta={<span>Buying Power</span>}
        action={
          <Link to="/market" className="font-semibold text-brand-ink hover:underline">
            Trade
          </Link>
        }
      />
      <WalletCard
        tone="savings"
        savingsTier={state.savingsTier}
        icon={PiggyBank}
        value={formatPeso(state.savingsBalance)}
        meta={
          <span className={`font-semibold tabular-nums ${savingsShown >= 0 ? "text-positive" : "text-negative"}`}>
            {formatSignedPeso(savingsShown)} {savingsSuffix}
          </span>
        }
      />
      <WalletCard
        tone="bank"
        savingsTier={state.savingsTier}
        icon={Landmark}
        value={formatPeso(state.bankBalance)}
        meta={<span>Payroll wallet</span>}
        action={
          <button type="button" onClick={onPayday} className="font-semibold text-brand-ink hover:underline">
            + Payday
          </button>
        }
      />
    </dl>
  );
}
