import { describe, expect, it } from "vitest";
import { emptyProgress, markLessonDone, recordQuiz } from "./academy.ts";
import { initState, quickPayday } from "./simulate.ts";
import {
  ACADEMY_KEY,
  loadAcademy,
  loadSim,
  loadTheme,
  RECAP_KEY,
  saveAcademy,
  saveSim,
  saveTheme,
  SIM_KEY,
  THEME_KEY,
  type KeyValueStore,
} from "./storage.ts";

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const V1_STATE = JSON.stringify({
  version: 1,
  month: 2,
  allocation: { "safe-saver": 33, "dividend-builder": 33, "growth-index": 34 },
  balances: { "safe-saver": 66000, "dividend-builder": 66000, "growth-index": 68000 },
  depositedByAsset: { "safe-saver": 66000, "dividend-builder": 66000, "growth-index": 68000 },
  history: [],
});

describe("simulation storage", () => {
  it("uses the Enbi keys", () => {
    expect(SIM_KEY).toBe("enbi:sim:v5");
    expect(RECAP_KEY).toBe("enbi:recap:v5");
    expect(ACADEMY_KEY).toBe("enbi:academy:v1");
    expect(THEME_KEY).toBe("enbi:theme");
  });

  it("ignores data saved under the old Vestie and prior Enbi keys", () => {
    const state = quickPayday(initState("diversified", 100_000, "quick"));
    const fallback = initState();
    const legacy = memoryStore({
      "vestie:sim:v2": JSON.stringify(state),
      "enbi:sim:v3": JSON.stringify(state),
      "enbi:sim:v4": JSON.stringify(state),
      "vestie:theme": "dark",
    });
    expect(loadSim(fallback, legacy)).toBe(fallback);
    expect(loadTheme(legacy)).toBe("system");
  });

  it("round-trips a saved v5 state", () => {
    const store = memoryStore();
    const state = quickPayday(quickPayday(initState("diversified", 100_000, "quick")));
    expect(saveSim(state, store)).toBe(true);
    expect(loadSim(initState(), store)).toEqual(state);
  });

  it("ignores v1 data", () => {
    const fallback = initState();
    expect(loadSim(fallback, memoryStore({ [SIM_KEY]: V1_STATE }))).toBe(fallback);
  });

  it("ignores v4 data saved under the v5 key", () => {
    const fallback = initState();
    const paid = quickPayday(initState("diversified", 100_000, "quick"));
    const { savingsPct, brokeragePct, ...rest } = paid;
    const v4 = { ...rest, version: 4 };
    expect(loadSim(fallback, memoryStore({ [SIM_KEY]: JSON.stringify(v4) }))).toBe(fallback);
    void savingsPct;
    void brokeragePct;
  });

  it("falls back on corrupt JSON, a missing store, or a wrong shape", () => {
    const fallback = initState();
    expect(loadSim(fallback, memoryStore({ [SIM_KEY]: "{not json" }))).toBe(fallback);
    expect(loadSim(fallback, null)).toBe(fallback);
    expect(loadSim(fallback, memoryStore({ [SIM_KEY]: JSON.stringify({ ...fallback, investingCash: -5 }) }))).toBe(fallback);
  });

  it("reports a failed write instead of throwing", () => {
    const full: KeyValueStore = {
      ...memoryStore(),
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    };
    expect(saveSim(initState(), full)).toBe(false);
  });
});

describe("academy storage", () => {
  it("round-trips progress", () => {
    const store = memoryStore();
    const progress = recordQuiz(markLessonDone(emptyProgress(), "expected-value", "what-is-ev"), "expected-value", 3);
    expect(saveAcademy(progress, store)).toBe(true);
    expect(loadAcademy(emptyProgress(), store)).toEqual(progress);
  });

  it("falls back on bad data", () => {
    const fallback = emptyProgress();
    expect(loadAcademy(fallback, memoryStore({ [ACADEMY_KEY]: '{"version":2}' }))).toBe(fallback);
    expect(
      loadAcademy(fallback, memoryStore({ [ACADEMY_KEY]: '{"version":1,"modules":{"x":{"lessonsDone":[1],"bestScore":null}}}' })),
    ).toBe(fallback);
  });
});

describe("theme storage", () => {
  it("stores light and dark as bare strings and clears for system", () => {
    const store = memoryStore();
    expect(loadTheme(store)).toBe("system");
    saveTheme("dark", store);
    expect(store.data.get(THEME_KEY)).toBe("dark");
    expect(loadTheme(store)).toBe("dark");
    saveTheme("system", store);
    expect(store.data.has(THEME_KEY)).toBe(false);
    expect(loadTheme(memoryStore({ [THEME_KEY]: "purple" }))).toBe("system");
  });
});
