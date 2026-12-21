import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { dividendLabel, dividendPolicy, formatDividendQuantity } from "../data/dividends.ts";
import { FUNDS } from "../data/funds.ts";
import { dateForDay, formatShortDate } from "../lib/calendar.ts";
import { formatCount, formatPeso } from "../lib/format.ts";
import { instrumentPath } from "../lib/instruments.ts";
import type { LedgerEntry, SimState, Wallet } from "../lib/simulate.ts";
import { WALLET_FROM_KIND, WALLET_META } from "../lib/wallets.ts";

const LIMIT = 12;

const WALLET_SHORT: Record<Wallet, string> = {
  bank: "Bank",
  savings: "Savings",
  investing: "Brokerage",
};

function badge(kind: string, tone?: keyof typeof WALLET_META) {
  const colors = tone ? WALLET_META[tone] : null;
  return (
    <span
      className="inline-flex rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-muted"
      style={colors ? { backgroundColor: colors.soft, color: colors.ink } : undefined}
    >
      {kind}
    </span>
  );
}

function describe(entry: LedgerEntry): {
  type: ReactNode;
  text: ReactNode;
  amount: string;
  amountColor?: string;
} {
  switch (entry.kind) {
    case "payday":
      return {
        type: badge("Payday", "bank"),
        text: "Deposited to Bank Account",
        amount: `+${formatPeso(entry.amount)}`,
        amountColor: WALLET_META.bank.ink,
      };
    case "interest":
      return {
        type: badge("Interest", "savings"),
        text: "Savings interest after tax",
        amount: `+${formatPeso(entry.amount)}`,
        amountColor: WALLET_META.savings.ink,
      };
    case "transfer":
      return {
        type: badge("Transfer", WALLET_FROM_KIND[entry.to]),
        text: (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: WALLET_META[WALLET_FROM_KIND[entry.from]].accent }} aria-hidden="true" />
            {WALLET_SHORT[entry.from]}
            <span aria-hidden="true">→</span>
            <span className="size-2 rounded-full" style={{ backgroundColor: WALLET_META[WALLET_FROM_KIND[entry.to]].accent }} aria-hidden="true" />
            {WALLET_SHORT[entry.to]}
          </span>
        ),
        amount: formatPeso(entry.amount),
        amountColor: WALLET_META[WALLET_FROM_KIND[entry.to]].ink,
      };
    case "fund":
      return {
        type: badge("Buy", "invested"),
        text: (
          <>
            Bought <Link to={instrumentPath(entry.id)} className="font-medium hover:text-brand-ink">{FUNDS[entry.id].name}</Link>
          </>
        ),
        amount: `−${formatPeso(entry.amount)}`,
        amountColor: WALLET_META.invested.ink,
      };
    case "fund-sell":
      return {
        type: badge("Sell", "brokerage"),
        text: (
          <>
            Sold <Link to={instrumentPath(entry.id)} className="font-medium hover:text-brand-ink">{FUNDS[entry.id].name}</Link>
          </>
        ),
        amount: `+${formatPeso(entry.amount)}`,
        amountColor: WALLET_META.brokerage.ink,
      };
    case "dividend": {
      const perShare = dividendPolicy(entry.id)?.dividendPerShareCentavos ?? 0;
      return {
        type: badge("Dividend", "brokerage"),
        text: (
          <>
            <Link to={instrumentPath(entry.id)} className="font-semibold hover:text-brand-ink">
              {dividendLabel(entry.id)}
            </Link>
            {` Dividend: ${formatDividendQuantity(entry.id, entry.quantity)} × ${formatPeso(perShare)} (${formatPeso(entry.gross)} gross − ${formatPeso(entry.tax)} 10% tax) → +${formatPeso(entry.net)} to Brokerage`}
          </>
        ),
        amount: `+${formatPeso(entry.net)}`,
        amountColor: WALLET_META.brokerage.ink,
      };
    }
    case "buy":
    case "sell":
      return {
        type: badge(entry.kind === "buy" ? "Buy" : "Sell", entry.kind === "buy" ? "invested" : "brokerage"),
        text: (
          <>
            {entry.kind === "buy" ? "Bought" : "Sold"} {formatCount(entry.shares)}{" "}
            <Link to={instrumentPath(entry.ticker)} className="font-semibold hover:text-brand-ink">
              {entry.ticker}
            </Link>
          </>
        ),
        amount: `${entry.kind === "buy" ? "−" : "+"}${formatPeso(entry.shares * entry.price)}`,
        amountColor: entry.kind === "buy" ? WALLET_META.invested.ink : WALLET_META.brokerage.ink,
      };
  }
}

export default function ActivityLog({ state }: { state: SimState }) {
  const recent = state.ledger.slice(-LIMIT).reverse();

  return (
    <section aria-labelledby="activity-heading" className="card p-5">
      <h2 id="activity-heading" className="flex items-center gap-2 text-base font-semibold">
        <History className="size-4 text-brand-ink" aria-hidden="true" />
        Recent Activity
      </h2>
      {recent.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No activity yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs text-ink-muted">
              <tr>
                <th scope="col" className="py-2.5 font-medium">Day</th>
                <th scope="col" className="py-2.5 font-medium">Type</th>
                <th scope="col" className="py-2.5 font-medium">Description</th>
                <th scope="col" className="py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recent.map((entry, index) => {
                const row = describe(entry);
                return (
                  <tr key={`${entry.day}-${state.ledger.length - index}`}>
                    <td className="py-3 tabular-nums text-ink-muted">{formatShortDate(dateForDay(entry.day, state.startDate))}</td>
                    <td className="py-3">{row.type}</td>
                    <td className="py-3">{row.text}</td>
                    <td className="py-3 text-right font-semibold tabular-nums" style={{ color: row.amountColor }}>
                      {row.amount}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
