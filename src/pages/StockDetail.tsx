import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Newspaper } from "lucide-react";
import FictionalBadge from "../components/FictionalBadge.tsx";
import PriceChart from "../components/PriceChart.tsx";
import TradePanel from "../components/TradePanel.tsx";
import { dividendPolicy, nextDividend } from "../data/dividends.ts";
import { eventsBetween, eventTags, type InstrumentId } from "../data/events.ts";
import { FUNDS } from "../data/funds.ts";
import { STOCKS } from "../data/stocks.ts";
import { useSimulation } from "../hooks/useSimulation.ts";
import { dateForDay, formatLongDate, formatShortDate } from "../lib/calendar.ts";
import { formatCompactCount, formatCompactPeso, formatCount, formatPeso, formatSignedPct, formatSignedPeso } from "../lib/format.ts";
import { resolveInstrument } from "../lib/instruments.ts";
import { HISTORY_DAYS, dailyChange, dayStats, lastTradingDay, priceRange } from "../lib/prices.ts";
import { isReit } from "../lib/simulate.ts";
import NotFound from "./NotFound.tsx";

interface Fact {
  label: string;
  value: string;
}

function dividendFacts(id: string, day: number): Fact[] {
  if (dividendPolicy(id) === null) {
    return [{ label: "Cash payout", value: "No scheduled cash payout in simulator" }];
  }
  const upcoming = nextDividend(id, day);
  if (!upcoming) return [];
  return [
    { label: "Payout / Share", value: formatPeso(upcoming.policy.dividendPerShareCentavos) },
    { label: "Next Ex-Dividend", value: formatShortDate(dateForDay(upcoming.exDay)) },
    { label: "Next Payout", value: formatShortDate(dateForDay(upcoming.payoutDay)) },
    { label: "Dividend Tax", value: "10% PH final withholding tax" },
  ];
}

function FactGrid({ id, title, facts, columns }: { id: string; title: string; facts: Fact[]; columns: string }) {
  return (
    <section aria-labelledby={id} className="card p-5">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <dl className={`mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm ${columns}`}>
        {facts.map((item) => (
          <div key={item.label}>
            <dt className="text-xs text-ink-muted">{item.label}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function NewsTimeline({ id, label, day }: { id: InstrumentId; label: string; day: number }) {
  const news = eventsBetween(-HISTORY_DAYS, day).filter(({ event }) => {
    const tags = eventTags(event);
    return (tags.tickers as string[]).includes(id) || (tags.funds as string[]).includes(id);
  });
  return (
    <section aria-labelledby="timeline-heading" className="card p-5">
      <h2 id="timeline-heading" className="flex items-center gap-2 text-lg font-semibold">
        <Newspaper className="size-5 text-brand-ink" aria-hidden="true" />
        News Timeline
      </h2>
      {news.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">No news for {label}.</p>
      ) : (
        <ol className="mt-4 space-y-4 border-l border-line pl-5">
          {news.map(({ event, dayIndex }) => {
            const effect = event.effects[id] ?? 0;
            return (
              <li key={`${event.id}-${dayIndex}`} className="relative">
                <span
                  className={`absolute -left-[1.6rem] top-1.5 size-2.5 rounded-full ${effect >= 0 ? "bg-positive" : "bg-negative"}`}
                  aria-hidden="true"
                />
                <p className="text-xs text-ink-muted">
                  <time dateTime={dateForDay(dayIndex)}>{formatLongDate(dateForDay(dayIndex))}</time>
                  {dayIndex < 0 && " · Before your run"}
                </p>
                <p className="mt-0.5 font-semibold">{event.headline}</p>
                <p className="mt-0.5 text-sm text-ink-muted">{event.body}</p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default function StockDetail() {
  const { ticker: param = "" } = useParams();
  const [searchParams] = useSearchParams();
  const sim = useSimulation();
  const { state } = sim;
  const instrument = resolveInstrument(param);
  if (instrument === null) return <NotFound />;

  const id: InstrumentId = instrument.kind === "fund" ? instrument.id : instrument.ticker;
  const tradingDay = lastTradingDay(state.day);
  const stats = dayStats(id, tradingDay);
  const change = dailyChange(id, state.day);
  const yearCloses = priceRange(id, state.day - 365, state.day).map((point) => point.price);
  const yearRange = `${formatPeso(Math.min(...yearCloses))} to ${formatPeso(Math.max(...yearCloses))}`;
  const price = stats.close;
  const side = searchParams.get("side") === "sell" ? "sell" : "buy";

  let badge: string;
  let title: string;
  let subtitle: string;
  let accent: string;
  let facts: Fact[];
  let about: { heading: string; description: string; items: Fact[] };

  if (instrument.kind === "fund") {
    const fund = FUNDS[instrument.id];
    badge = "Fund";
    title = fund.name;
    subtitle = `${fund.category} fund · ${fund.analogy}`;
    accent = `var(--chart-${fund.id})`;
    facts = [
      { label: "Unit Price", value: formatPeso(price) },
      { label: "52-Week Range", value: yearRange },
      { label: "Risk", value: `${fund.risk} of 3` },
      { label: "Category", value: fund.category },
      ...dividendFacts(instrument.id, state.day),
    ];
    about = {
      heading: `About ${fund.name}`,
      description: fund.description,
      items: [
        { label: "Similar To", value: fund.analogy },
        { label: "How It Trades", value: "By peso amount at the daily unit price" },
      ],
    };
  } else {
    const stock = STOCKS[instrument.ticker];
    const reit = isReit(instrument.ticker);
    badge = stock.ticker;
    title = stock.name;
    subtitle = reit ? `REIT · ${stock.subsector}` : stock.sector;
    accent = stock.color;
    facts = [
      { label: "Open", value: formatPeso(stats.open) },
      { label: "High", value: formatPeso(stats.high) },
      { label: "Low", value: formatPeso(stats.low) },
      { label: "52-Week Range", value: yearRange },
      { label: "Market Cap", value: formatCompactPeso(price * stock.sharesOutstanding) },
      { label: "P/E Ratio", value: (price / stock.eps).toFixed(1) },
      ...(dividendPolicy(instrument.ticker) !== null
        ? [{ label: reit ? "Illustrative Distribution Yield" : "Illustrative Dividend Yield", value: `${(stock.dividendYield * 100).toFixed(1)}%` }]
        : []),
      { label: "Volume", value: formatCompactCount(stats.volume) },
      ...dividendFacts(instrument.ticker, state.day),
    ];
    about = {
      heading: `About ${stock.name}`,
      description: stock.description,
      items: [
        { label: "Sector", value: `${stock.sector} · ${stock.subsector}` },
        { label: "Founded", value: String(stock.founded) },
        { label: "Headquarters", value: stock.headquarters },
        { label: "Shares Outstanding", value: formatCount(stock.sharesOutstanding) },
      ],
    };
  }

  return (
    <div className="relative mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="glow -left-40 -top-20 size-96" aria-hidden="true" />
      <Link to="/market" className="btn-ghost relative -ml-3">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Market
      </Link>

      <header className="relative mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-2.5 py-0.5 text-sm font-bold" style={{ boxShadow: `inset 0 0 0 2px ${accent}` }}>
              {badge}
            </span>
            {instrument.kind === "stock" && isReit(instrument.ticker) && (
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-ink-muted">REIT</span>
            )}
            {instrument.kind === "stock" && <FictionalBadge />}
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {subtitle} · Close on {formatLongDate(dateForDay(tradingDay))}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-4xl font-bold tabular-nums">{formatPeso(price)}</p>
          <p className={`text-sm font-semibold tabular-nums ${change.pct >= 0 ? "text-positive" : "text-negative"}`}>
            {formatSignedPeso(change.amount)} ({formatSignedPct(change.pct)})
          </p>
        </div>
      </header>

      <div className="relative mt-6 grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <PriceChart id={id} day={state.day} label={instrument.kind === "fund" ? title : badge} />
          <FactGrid
            id="stats-heading"
            title="Key Statistics"
            facts={facts}
            columns={instrument.kind === "fund" ? "sm:grid-cols-2" : "sm:grid-cols-4"}
          />
          <section aria-labelledby="about-heading" className="card p-5">
            <h2 id="about-heading" className="text-lg font-semibold">
              {about.heading}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{about.description}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {about.items.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-ink-muted">{item.label}</dt>
                  <dd className="mt-0.5 font-medium">{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <NewsTimeline id={id} label={instrument.kind === "fund" ? title : badge} day={state.day} />
        </div>

        <div className="lg:sticky lg:top-20 lg:self-start">
          <TradePanel
            key={`${id}-${side}`}
            state={state}
            instrument={instrument}
            initialSide={side}
            onStockOrder={(orderSide, shares) => {
              if (orderSide === "buy") sim.buy(id, shares);
              else sim.sell(id, shares);
            }}
            onFundOrder={(orderSide, order) => {
              if (orderSide === "sell") sim.sellFund(id, order);
              else if (order !== "all") sim.buyFund(id, order);
            }}
          />
          <p className="mt-3 text-xs text-ink-muted">
            Uses Buying Power · advance time in the{" "}
            <Link to="/simulate" className="font-medium text-brand-ink underline underline-offset-2">
              Sandbox
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
