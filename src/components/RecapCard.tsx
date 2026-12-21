import { useState } from "react";
import { Check, Share2, Sprout } from "lucide-react";
import { formatLongDate } from "../lib/calendar.ts";
import { formatPeso, formatSignedPct, formatSignedPeso } from "../lib/format.ts";
import type { Recap } from "../lib/simulate.ts";
import { walletCopy } from "../lib/wallets.ts";

function recapText(recap: Recap): string {
  const best = recap.best ? ` Best performer: ${recap.best.name}.` : "";
  return (
    `My Enbi Recap on ${formatLongDate(recap.date)}: ` +
    `${recap.paydays} ${recap.paydays === 1 ? "payday" : "paydays"}, deposited ${formatPeso(recap.deposited)}. ` +
    `Bank ${formatPeso(recap.bankBalance)}, savings ${formatPeso(recap.savingsBalance)}, ` +
    `buying power ${formatPeso(recap.investingCash)}, invested ${formatPeso(recap.invested)}, ` +
    `net worth ${formatPeso(recap.netWorth)} (${formatSignedPct(recap.gainPct)}). ` +
    `A HYSA earned ${formatPeso(recap.savingsDelta)} more than a traditional bank. ` +
    `Dividends earned ${formatPeso(recap.dividendsEarned)} (net of 10% tax).${best} ` +
    `Turn your bets into assets: ${window.location.origin}/simulate`
  );
}

export default function RecapCard({ recap }: { recap: Recap }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const text = recapText(recap);
    try {
      if (navigator.share) {
        await navigator.share({ title: "My Enbi Recap", text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus("copied");
      window.setTimeout(() => setStatus("idle"), 2500);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("failed");
    }
  }

  const headline = [
    { label: "Bank Account", value: formatPeso(recap.bankBalance) },
    { label: "Savings", value: formatPeso(recap.savingsBalance) },
    { label: "Buying Power", value: formatPeso(recap.investingCash) },
    { label: "Invested", value: formatPeso(recap.invested) },
  ];

  const rows = [
    { label: "Net Worth", value: formatPeso(recap.netWorth) },
    { label: "Dividends Earned", value: formatPeso(recap.dividendsEarned) },
    { label: "HYSA Delta", value: formatSignedPeso(recap.savingsDelta) },
    { label: "Tier", value: walletCopy("savings", recap.savingsTier).label },
    { label: "Paydays", value: String(recap.paydays) },
    { label: "Deposited", value: formatPeso(recap.deposited) },
    { label: "Gain", value: `${formatSignedPeso(recap.gain)} (${formatSignedPct(recap.gainPct)})` },
    { label: "Best", value: recap.best ? recap.best.name : "—" },
  ];

  return (
    <section aria-labelledby="recap-heading" className="card relative flex h-full flex-col overflow-hidden p-5 sm:p-6">
      <div className="glow -right-16 -top-16 size-48" aria-hidden="true" />
      <Sprout className="pointer-events-none absolute -bottom-6 -right-6 size-32 text-brand-ink opacity-[0.07]" aria-hidden="true" />
      <h2 id="recap-heading" className="relative flex items-center gap-2 text-lg font-semibold tracking-tight sm:text-xl">
        <Sprout className="size-5 text-brand-ink" aria-hidden="true" />
        Recap
      </h2>
      <p className="relative text-xs text-ink-muted">
        Day {recap.days} · {formatLongDate(recap.date)}
      </p>
      <dl className="relative mt-3 grid grid-cols-2 gap-2">
        {headline.map((item) => (
          <div key={item.label} className="rounded-2xl bg-surface-2 p-3">
            <dt className="text-xs text-ink-muted">{item.label}</dt>
            <dd className="font-bold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
      <dl className="relative mt-3 divide-y divide-line text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd className="min-w-0 text-right font-semibold tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      <div className="relative mt-auto pt-4">
        <button type="button" onClick={share} disabled={recap.paydays === 0} className="btn-secondary w-full">
          {status === "copied" ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
          {status === "copied" ? "Copied" : "Share"}
        </button>
        <p className="mt-2 min-h-5 text-xs text-ink-muted" role="status">
          {status === "failed" ? "Share failed." : "\u00a0"}
        </p>
      </div>
    </section>
  );
}
