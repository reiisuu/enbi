import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import ActionPanel from "../components/ActionPanel.tsx";
import ActivityLog from "../components/ActivityLog.tsx";
import AllocationPanel from "../components/AllocationPanel.tsx";
import Holdings from "../components/Holdings.tsx";
import NewsStrip from "../components/NewsStrip.tsx";
import PortfolioChart from "../components/PortfolioChart.tsx";
import ProjectionsPanel from "../components/ProjectionsPanel.tsx";
import RecapCard from "../components/RecapCard.tsx";
import SummaryCards from "../components/SummaryCards.tsx";
import { isPresetId, PRESETS } from "../data/funds.ts";
import { useSimulation } from "../hooks/useSimulation.ts";
import { buildRecap, canCollectPayday, presetForAllocation } from "../lib/simulate.ts";

type Tab = "sandbox" | "projections";

const PAGE = "relative mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8";

export default function Simulate() {
  const sim = useSimulation();
  const { state, applyPreset } = sim;
  const [searchParams, setSearchParams] = useSearchParams();
  const presetParam = searchParams.get("preset");
  const requested = isPresetId(presetParam) ? presetParam : null;
  const isFresh = state.ledger.length === 0 && state.day === 0;
  const pendingPreset = requested && !isFresh ? requested : null;
  const tabParam = searchParams.get("tab");
  const [tab, setTab] = useState<Tab>(tabParam === "projections" ? "projections" : "sandbox");

  useEffect(() => {
    if (presetParam === null) return;
    if (requested && isFresh) applyPreset(requested);
    if (!requested || isFresh) {
      setSearchParams(
        (params) => {
          params.delete("preset");
          return params;
        },
        { replace: true },
      );
    }
  }, [presetParam, requested, isFresh, applyPreset, setSearchParams]);

  function clearPreset() {
    setSearchParams(
      (params) => {
        params.delete("preset");
        return params;
      },
      { replace: true },
    );
  }

  function selectTab(next: Tab) {
    setTab(next);
    setSearchParams(
      (params) => {
        if (next === "projections") params.set("tab", "projections");
        else params.delete("tab");
        return params;
      },
      { replace: true },
    );
  }

  function handleReset() {
    if (isFresh || window.confirm("Start over? This clears wallets and trades on this device.")) {
      sim.reset(presetForAllocation(state.allocation, state.investingCash) ?? undefined);
    }
  }

  function triggerPayday() {
    document.getElementById("payday-actions")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (state.mode === "quick") sim.quickPayday();
    else if (canCollectPayday(state)) sim.collectPayday();
  }

  return (
    <>
      {tab === "sandbox" && <NewsStrip day={state.day} limit={8} />}

      <div className={PAGE}>
        <div className="glow -left-40 -top-20 size-96" aria-hidden="true" />
        <header className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Sandbox</h1>
            <div role="tablist" aria-label="Sandbox Views" className="inline-flex rounded-full border border-line bg-surface-2 p-0.5">
              {(
                [
                  { id: "sandbox" as const, label: "Live" },
                  { id: "projections" as const, label: "Projections" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls={`panel-${item.id}`}
                  onClick={() => selectTab(item.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                    tab === item.id ? "bg-surface text-brand-ink shadow-sm" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={handleReset} className="btn-secondary py-2 text-sm">
            <RotateCcw className="size-4" aria-hidden="true" />
            Reset
          </button>
        </header>

        {pendingPreset && tab === "sandbox" && (
          <div
            role="alert"
            className="relative mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm">
              Start a new run with <strong>{PRESETS[pendingPreset].label}</strong>?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  sim.reset(pendingPreset);
                  clearPreset();
                }}
                className="btn-primary py-1.5 text-sm"
              >
                Start New
              </button>
              <button type="button" onClick={clearPreset} className="btn-secondary py-1.5 text-sm">
                Keep Run
              </button>
            </div>
          </div>
        )}

        {tab === "sandbox" ? (
          <div id="panel-sandbox" role="tabpanel" aria-labelledby="tab-sandbox" className="relative mt-5 space-y-5">
            <SummaryCards state={state} onPayday={triggerPayday} />

            <section aria-label="Sandbox Workspace" className="grid gap-5 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 space-y-5 lg:col-span-7">
                <Holdings state={state} />
                <PortfolioChart state={state} />
              </div>
              <div className="lg:col-span-5">
                <ActionPanel
                  state={state}
                  onNextDay={sim.nextDay}
                  onSkip={sim.skipToPayday}
                  onSkipToDividend={sim.skipToDividendPayout}
                  onCollect={sim.collectPayday}
                  onQuick={sim.quickPayday}
                  onMode={sim.setMode}
                  onPayday={sim.setPaydayAmount}
                  onTransfer={sim.transfer}
                  onTier={sim.setSavingsTier}
                />
              </div>
            </section>

            <section aria-label="Auto-Invest and Recap" className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
              <div className="min-h-0 h-full">
                <AllocationPanel
                  state={state}
                  onAutoInvest={sim.setAutoInvest}
                  onSavingsAmount={sim.setSavingsAmount}
                  onBrokerageAmount={sim.setBrokerageAmount}
                />
              </div>
              <div className="min-h-0 h-full">
                <RecapCard recap={buildRecap(state)} />
              </div>
            </section>

            <ActivityLog state={state} />
          </div>
        ) : (
          <div id="panel-projections" role="tabpanel" aria-labelledby="tab-projections" className="relative mt-5">
            <ProjectionsPanel />
          </div>
        )}
      </div>
    </>
  );
}
