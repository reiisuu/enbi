import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SavingsTier } from "../data/savings.ts";
import { dateForDay, formatShortDate } from "../lib/calendar.ts";
import { SERIES_COLORS, thin, tooltipStyle } from "../lib/chart.ts";
import { formatCompactPeso, formatPeso } from "../lib/format.ts";
import { valueSeries, type SimState, type ValuePoint } from "../lib/simulate.ts";
import { walletCopy } from "../lib/wallets.ts";
import RangeTabs, { type Range } from "./RangeTabs.tsx";

type SeriesKey = Exclude<keyof ValuePoint, "day">;

function summaryLines(savingsTier: SavingsTier): readonly { key: SeriesKey; label: string }[] {
  return [
    { key: "bank", label: "Bank Account" },
    { key: "savings", label: walletCopy("savings", savingsTier).label },
    { key: "investingCash", label: "Brokerage Cash" },
    { key: "invested", label: "Invested" },
  ];
}

function seriesList(savingsTier: SavingsTier): readonly { key: SeriesKey; label: string }[] {
  return [
    { key: "bank", label: "Bank Account" },
    { key: "savings", label: walletCopy("savings", savingsTier).label },
    { key: "investingCash", label: "Brokerage Cash" },
    { key: "safe-saver", label: "Safe Saver" },
    { key: "dividend-builder", label: "Dividend Builder" },
    { key: "growth-index", label: "Growth Index" },
    { key: "stocks", label: "Stocks and REITs" },
    { key: "deposited", label: "Deposited" },
  ];
}

function seriesLabels(savingsTier: SavingsTier): Record<SeriesKey, string> {
  return {
    total: "Net Worth",
    bank: "Bank Account",
    savings: walletCopy("savings", savingsTier).label,
    investingCash: "Brokerage Cash",
    invested: "Invested Portfolio",
    deposited: "Deposited",
    stocks: "Stocks and REITs",
    "safe-saver": "Safe Saver",
    "dividend-builder": "Dividend Builder",
    "growth-index": "Growth Index",
  };
}

const RANGES: readonly Range[] = [
  { label: "1M", days: 30 },
  { label: "3M", days: 91 },
  { label: "1Y", days: 365 },
  { label: "All", days: null },
];

export default function PortfolioChart({ state }: { state: SimState }) {
  const [view, setView] = useState<"combined" | "separate">("combined");
  const [range, setRange] = useState<Range>(RANGES[3] as Range);
  const [hidden, setHidden] = useState<Set<SeriesKey>>(() => new Set());

  const from = range.days === null ? 0 : Math.max(0, state.day - range.days);
  const data = thin(valueSeries(state, from, state.day));
  const hasMoney = state.ledger.length > 0;

  function toggle(key: SeriesKey) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const savingsTier = state.savingsTier;
  const SUMMARY_LINES = summaryLines(savingsTier);
  const SERIES = seriesList(savingsTier);
  const LABELS = seriesLabels(savingsTier);
  const nameOf = (key: string) => LABELS[key as SeriesKey] ?? key;

  return (
    <section aria-labelledby="chart-heading" className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="chart-heading" className="text-lg font-semibold">
          Performance
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Chart View" className="inline-flex rounded-full border border-line bg-surface-2 p-0.5">
            {(["combined", "separate"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={view === option}
                onClick={() => setView(option)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  view === option ? "bg-surface text-brand-ink shadow-sm" : "text-ink-muted hover:text-ink"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <RangeTabs ranges={RANGES} value={range} onChange={setRange} label="Portfolio Chart Range" />
        </div>
      </div>

      {view === "separate" && (
        <fieldset className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
          <legend className="sr-only">Lines to Show</legend>
          {SERIES.map((series) => (
            <label key={series.key} className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
              <input type="checkbox" checked={!hidden.has(series.key)} onChange={() => toggle(series.key)} className="accent-brand-600" />
              <span className="size-2.5 rounded-full" style={{ backgroundColor: SERIES_COLORS[series.key] }} aria-hidden="true" />
              {series.label}
            </label>
          ))}
        </fieldset>
      )}

      {!hasMoney ? (
        <p className="mt-4 flex h-72 items-center justify-center rounded-2xl bg-surface-2 text-center text-sm text-ink-muted">
          Chart appears after your first payday.
        </p>
      ) : (
        <div
          className="mt-4 h-72"
          role="img"
          aria-label={`Net worth from ${formatShortDate(dateForDay(from))} to ${formatShortDate(dateForDay(state.day))}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 12, fill: "var(--chart-axis)" }}
                stroke="var(--chart-grid)"
                tickFormatter={(day: number) => formatShortDate(dateForDay(day))}
                minTickGap={24}
              />
              <YAxis
                width={64}
                tick={{ fontSize: 12, fill: "var(--chart-axis)" }}
                stroke="var(--chart-grid)"
                tickFormatter={(value: number) => formatCompactPeso(value)}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(day) => formatShortDate(dateForDay(Number(day)))}
                formatter={(value, name) => [formatPeso(Number(value)), nameOf(String(name))]}
              />
              {view === "combined" ? (
                <>
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke={SERIES_COLORS.total}
                    fill={SERIES_COLORS.total}
                    fillOpacity={0.14}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  {SUMMARY_LINES.map((series) => (
                    <Line
                      key={series.key}
                      type="monotone"
                      dataKey={series.key}
                      stroke={SERIES_COLORS[series.key]}
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  ))}
                  <Line
                    type="stepAfter"
                    dataKey="deposited"
                    stroke={SERIES_COLORS.deposited}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                </>
              ) : (
                SERIES.filter((series) => !hidden.has(series.key)).map((series) => (
                  <Line
                    key={series.key}
                    type={series.key === "deposited" ? "stepAfter" : "monotone"}
                    dataKey={series.key}
                    stroke={SERIES_COLORS[series.key]}
                    strokeWidth={2}
                    strokeDasharray={series.key === "deposited" ? "4 4" : undefined}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {view === "combined" && hasMoney && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {[{ key: "total" as const, label: "Net Worth" }, ...SUMMARY_LINES, { key: "deposited" as const, label: "Deposited" }].map(
            (item) => (
              <span key={item.key} className="inline-flex items-center gap-1.5">
                <span className="h-1 w-4 rounded-full" style={{ backgroundColor: SERIES_COLORS[item.key] }} aria-hidden="true" />
                {item.label}
              </span>
            ),
          )}
        </div>
      )}
    </section>
  );
}
