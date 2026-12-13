import { useState, type ReactNode } from "react";
import { Calculator, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FINAL_TAX_BPS, formatRate, SAVINGS_SOURCES } from "../data/savings.ts";
import { tooltipStyle } from "../lib/chart.ts";
import { formatCompactPeso, formatPeso } from "../lib/format.ts";
import {
  DEFAULT_PROJECTION_INPUTS,
  HYSA_RATE_PRESETS,
  MONTHLY_PRESETS,
  PROJECTION_HORIZONS,
  netEffectivePct,
  projectCashflows,
  type ProjectionHorizon,
  type ProjectionInputs,
} from "../lib/projections.ts";
import PesoInput from "./PesoInput.tsx";

const HYSA_STROKE = "#38BDF8";
const TRADITIONAL_STROKE = "#64748B";
const PORTFOLIO_STROKE = "#10B981";

function PresetChips({
  label,
  value,
  options,
  format,
  onSelect,
}: {
  label: string;
  value: number;
  options: readonly number[];
  format: (value: number) => string;
  onSelect: (value: number) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onSelect(option)}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
            value === option
              ? "border-primary bg-primary text-on-primary"
              : "border-line text-ink-muted hover:border-brand-500 hover:text-ink"
          }`}
        >
          {format(option)}
        </button>
      ))}
    </div>
  );
}

function HorizonPills({
  value,
  onChange,
}: {
  value: ProjectionHorizon;
  onChange: (years: ProjectionHorizon) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Time Horizon" className="flex flex-wrap gap-2">
      {PROJECTION_HORIZONS.map((years) => (
        <button
          key={years}
          type="button"
          role="radio"
          aria-checked={value === years}
          onClick={() => onChange(years)}
          className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold tabular-nums transition-colors ${
            value === years
              ? "border-primary bg-primary text-on-primary"
              : "border-line bg-surface-2 text-ink-muted hover:border-brand-500 hover:text-ink"
          }`}
        >
          {years}Y
        </button>
      ))}
    </div>
  );
}

function MonthlyAllocationField({
  id,
  title,
  hint,
  icon,
  value,
  onChange,
}: {
  id: string;
  title: string;
  hint: string;
  icon: ReactNode;
  value: number;
  onChange: (centavos: number) => void;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface-2/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold">
            {icon}
            {title}
          </p>
          <p className="mt-1 text-xs text-ink-muted">{hint}</p>
        </div>
        <div className="w-40 shrink-0">
          <PesoInput id={id} label={title} value={value} onCommit={onChange} />
        </div>
      </div>
      <div className="mt-3">
        <PresetChips label={`${title} Presets`} value={value} options={MONTHLY_PRESETS} format={formatPeso} onSelect={onChange} />
      </div>
      <p className="mt-2 text-xs tabular-nums text-ink-muted">₱ / month</p>
    </div>
  );
}

function SummaryStat({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 tabular-nums ${emphasize ? "text-lg font-bold" : "text-base font-semibold"}`}>{value}</dd>
    </div>
  );
}

export default function ProjectionsPanel() {
  const [inputs, setInputs] = useState<ProjectionInputs>(DEFAULT_PROJECTION_INPUTS);
  const series = projectCashflows(inputs);
  const chartData = series.years.map((row) => ({
    year: row.year === 0 ? "Start" : `Y${row.year}`,
    portfolio: row.portfolio,
    hysa: row.hysa,
    traditional: row.traditional,
  }));

  function patch(partial: Partial<ProjectionInputs>) {
    setInputs((current) => ({ ...current, ...partial }));
  }

  const hysaNet = netEffectivePct(inputs.hysaRateBps);
  const bankNet = netEffectivePct(inputs.traditionalRateBps);

  return (
    <section aria-labelledby="projections-heading" className="space-y-6">
      <div className="card space-y-5 p-5 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="projections-heading" className="flex items-center gap-2 text-lg font-semibold sm:text-xl">
              <Calculator className="size-5 shrink-0 text-brand-ink" aria-hidden="true" />
              Projections
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              What-if only — does not change Live Sandbox wallets. Interest shown after the 20% final withholding tax.
            </p>
          </div>
          <div className="flex min-w-0 flex-col items-stretch gap-2 sm:items-end">
            <p className="text-xs font-medium text-ink-muted">Time horizon</p>
            <HorizonPills value={inputs.years} onChange={(years) => patch({ years })} />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <MonthlyAllocationField
            id="proj-monthly-invest"
            title="Monthly Investment"
            hint="Brokerage / portfolio curve"
            icon={<TrendingUp className="size-4 text-positive" aria-hidden="true" />}
            value={inputs.monthlyInvest}
            onChange={(monthlyInvest) => patch({ monthlyInvest })}
          />
          <MonthlyAllocationField
            id="proj-monthly-savings"
            title="Monthly Savings"
            hint="Compared in HYSA vs traditional bank"
            icon={<PiggyBank className="size-4" style={{ color: HYSA_STROKE }} aria-hidden="true" />}
            value={inputs.monthlySavings}
            onChange={(monthlySavings) => patch({ monthlySavings })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="min-w-0">
            <label htmlFor="proj-return" className="text-sm font-medium">
              Portfolio return
            </label>
            <div className="relative mt-1">
              <input
                id="proj-return"
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={inputs.portfolioReturnPct}
                onChange={(event) => patch({ portfolioReturnPct: Number(event.target.value) })}
                className="field pr-14"
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-muted">
                % / yr
              </span>
            </div>
          </div>
          <div className="min-w-0 sm:col-span-2 lg:col-span-2">
            <p className="text-sm font-medium">HYSA base rate</p>
            <p className="mt-0.5 text-xs text-ink-muted">
              Gross {formatRate(inputs.hysaRateBps)} → ~{hysaNet.toFixed(2)}% net after {FINAL_TAX_BPS / 100}% FWT
            </p>
            <div className="mt-2">
              <PresetChips
                label="HYSA Rate Presets"
                value={inputs.hysaRateBps}
                options={HYSA_RATE_PRESETS}
                format={(bps) => formatRate(bps)}
                onSelect={(hysaRateBps) => patch({ hysaRateBps })}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="card min-w-0 space-y-4 p-5 sm:p-6 lg:col-span-8">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Wallet className="size-4 text-positive" aria-hidden="true" />
                Investment projection
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                {formatPeso(inputs.monthlyInvest)} / mo at {inputs.portfolioReturnPct}% / yr
              </p>
            </div>
          </div>
          <div className="h-64 min-w-0 sm:h-72" role="img" aria-label={`Investment projection over ${inputs.years} years`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 4 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 12, fill: "var(--chart-axis)" }} stroke="var(--chart-grid)" />
                <YAxis
                  width={56}
                  tick={{ fontSize: 12, fill: "var(--chart-axis)" }}
                  stroke="var(--chart-grid)"
                  tickFormatter={(value: number) => formatCompactPeso(value)}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatPeso(Number(value))} />
                <Legend wrapperStyle={{ paddingTop: 8 }} />
                <Line
                  type="monotone"
                  dataKey="portfolio"
                  name="Portfolio"
                  stroke={PORTFOLIO_STROKE}
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <dl className="card grid min-w-0 gap-4 p-5 sm:p-6 lg:col-span-4">
          <SummaryStat label={`After ${inputs.years} years — portfolio`} value={formatPeso(series.final.portfolio)} emphasize />
          <SummaryStat label="Total invested" value={formatPeso(series.final.investDeposited)} />
          <SummaryStat label="Growth above principal" value={formatPeso(series.portfolioInterest)} />
        </dl>
      </div>

      <div className="card min-w-0 space-y-5 p-5 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            <h3 className="text-base font-semibold sm:text-lg">Savings: HYSA vs traditional bank</h3>
            <p className="mt-1 text-sm text-ink-muted">
              Same {formatPeso(inputs.monthlySavings)} / mo for {inputs.years} years. HYSA {formatRate(inputs.hysaRateBps)}{" "}
              (~{hysaNet.toFixed(2)}% net) vs traditional {formatRate(inputs.traditionalRateBps)} (~{bankNet.toFixed(2)}% net),
              both after 20% final tax.
            </p>
          </div>
          <a
            href={SAVINGS_SOURCES.tax.url}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-xs font-medium text-brand-ink underline-offset-2 hover:underline"
          >
            About the 20% FWT
          </a>
        </div>

        <div className="h-64 min-w-0 sm:h-80" role="img" aria-label={`HYSA versus traditional bank over ${inputs.years} years`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 4 }}>
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="year" tick={{ fontSize: 12, fill: "var(--chart-axis)" }} stroke="var(--chart-grid)" />
              <YAxis
                width={56}
                tick={{ fontSize: 12, fill: "var(--chart-axis)" }}
                stroke="var(--chart-grid)"
                tickFormatter={(value: number) => formatCompactPeso(value)}
              />
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatPeso(Number(value))} />
              <Legend wrapperStyle={{ paddingTop: 8 }} />
              <Line
                type="monotone"
                dataKey="hysa"
                name="HYSA (digital bank)"
                stroke={HYSA_STROKE}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="traditional"
                name="Traditional bank"
                stroke={TRADITIONAL_STROKE}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-line p-4" style={{ borderColor: `${HYSA_STROKE}66` }}>
            <p className="text-sm font-semibold" style={{ color: HYSA_STROKE }}>
              HYSA (digital bank)
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {formatRate(inputs.hysaRateBps)} gross · ~{hysaNet.toFixed(2)}% net
            </p>
            <dl className="mt-4 grid gap-3">
              <SummaryStat label="Total principal deposited" value={formatPeso(series.savings.deposited)} />
              <SummaryStat label="Net interest earned (after 20% tax)" value={formatPeso(series.savings.hysaInterest)} />
              <SummaryStat label="Final balance" value={formatPeso(series.savings.hysaFinal)} emphasize />
            </dl>
          </div>

          <div className="min-w-0 rounded-2xl border border-line p-4">
            <p className="text-sm font-semibold" style={{ color: TRADITIONAL_STROKE }}>
              Traditional bank
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {formatRate(inputs.traditionalRateBps)} gross · ~{bankNet.toFixed(2)}% net
            </p>
            <dl className="mt-4 grid gap-3">
              <SummaryStat label="Total principal deposited" value={formatPeso(series.savings.deposited)} />
              <SummaryStat label="Net interest earned (after 20% tax)" value={formatPeso(series.savings.traditionalInterest)} />
              <SummaryStat label="Final balance" value={formatPeso(series.savings.traditionalFinal)} emphasize />
            </dl>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-positive/30 bg-positive/10 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-positive">Extra pesos earned with HYSA</p>
            <p className="mt-0.5 text-xs text-ink-muted">Opportunity cost of leaving the same monthly savings in a traditional account</p>
          </div>
          <p className="shrink-0 rounded-full bg-positive px-3 py-1.5 text-sm font-bold tabular-nums text-white">
            +{formatPeso(series.savings.hysaAdvantage)}
          </p>
        </div>
      </div>
    </section>
  );
}
