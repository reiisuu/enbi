import { useSyncExternalStore } from "react";
import type { FundId, PresetId } from "../data/funds.ts";
import type { SavingsTier } from "../data/savings.ts";
import * as sim from "../lib/simulate.ts";
import { loadSim, saveRecap, saveSim } from "../lib/storage.ts";

type Listener = () => void;

let current: sim.SimState | null = null;
const listeners = new Set<Listener>();

function getState(): sim.SimState {
  current ??= loadSim(sim.initState());
  return current;
}

function update(change: (state: sim.SimState) => sim.SimState) {
  const before = getState();
  const next = change(before);
  if (next === before) return;
  current = next;
  saveSim(next);
  saveRecap(sim.buildRecap(next));
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const simulationActions = {
  nextDay: () => update(sim.nextDay),
  skipToPayday: () => update(sim.skipToPayday),
  skipToDividendPayout: () => update(sim.skipToDividendPayout),
  collectPayday: () => update(sim.collectPayday),
  quickPayday: () => update(sim.quickPayday),
  setMode: (mode: sim.Mode) => update((state) => sim.setMode(state, mode)),
  setPaydayAmount: (amount: number) => update((state) => sim.setPaydayAmount(state, amount)),
  setSavingsTier: (tier: SavingsTier) => update((state) => sim.setSavingsTier(state, tier)),
  setAutoInvest: (on: boolean) => update((state) => sim.setAutoInvest(state, on)),
  setSavingsAmount: (centavos: number) => update((state) => sim.setSavingsAmount(state, centavos)),
  setBrokerageAmount: (centavos: number) => update((state) => sim.setBrokerageAmount(state, centavos)),
  setFundAmount: (id: FundId, amount: number) => update((state) => sim.setAllocation(state, id, amount)),
  applyPreset: (preset: PresetId) => update((state) => sim.applyPreset(state, preset)),
  transfer: (from: sim.Wallet, to: sim.Wallet, amount: number) => update((state) => sim.transfer(state, from, to, amount)),
  buy: (ticker: string, shares: number) => update((state) => sim.buy(state, ticker, shares)),
  sell: (ticker: string, shares: number) => update((state) => sim.sell(state, ticker, shares)),
  buyFund: (id: string, amount: number) => update((state) => sim.buyFund(state, id, amount)),
  sellFund: (id: string, order: sim.FundOrder) => update((state) => sim.sellFund(state, id, order)),
  reset: (preset?: PresetId) => update((state) => sim.initState(preset, state.paydayAmount, state.mode, state.savingsTier)),
};

export function getSimulationState(): sim.SimState {
  return getState();
}

export function reloadSimulation(): void {
  current = null;
}

export function useSimulation() {
  const state = useSyncExternalStore(subscribe, getState, getState);
  return { state, ...simulationActions };
}
