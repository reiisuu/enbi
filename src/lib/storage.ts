import { isAcademyProgress, type AcademyProgress } from "./academy.ts";
import { isSimState, type Recap, type SimState } from "./simulate.ts";

export const SIM_KEY = "enbi:sim:v6";
export const RECAP_KEY = "enbi:recap:v6";
export const ACADEMY_KEY = "enbi:academy:v1";
export const THEME_KEY = "enbi:theme";

export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type ThemePreference = "system" | "light" | "dark";

export interface SavedRecap extends Recap {
  savedAt: string;
}

/** Reading `localStorage` can throw when storage is blocked, so access goes through here. */
export function browserStore(): KeyValueStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read<T>(key: string, guard: (value: unknown) => value is T, fallback: T, store: KeyValueStore | null): T {
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown, store: KeyValueStore | null): boolean {
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSim(fallback: SimState, store: KeyValueStore | null = browserStore()): SimState {
  return read(SIM_KEY, isSimState, fallback, store);
}

export function saveSim(state: SimState, store: KeyValueStore | null = browserStore()): boolean {
  return write(SIM_KEY, state, store);
}

export function saveRecap(recap: Recap, store: KeyValueStore | null = browserStore()): boolean {
  const saved: SavedRecap = { ...recap, savedAt: new Date().toISOString() };
  return write(RECAP_KEY, saved, store);
}

export function loadAcademy(fallback: AcademyProgress, store: KeyValueStore | null = browserStore()): AcademyProgress {
  return read(ACADEMY_KEY, isAcademyProgress, fallback, store);
}

export function saveAcademy(progress: AcademyProgress, store: KeyValueStore | null = browserStore()): boolean {
  return write(ACADEMY_KEY, progress, store);
}

/** The theme is stored as a bare string so the pre-paint script in `index.html` can read it without parsing. */
export function loadTheme(store: KeyValueStore | null = browserStore()): ThemePreference {
  try {
    const saved = store?.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

export function saveTheme(preference: ThemePreference, store: KeyValueStore | null = browserStore()): void {
  try {
    if (preference === "system") store?.removeItem(THEME_KEY);
    else store?.setItem(THEME_KEY, preference);
  } catch {
    // Storage is blocked; the choice still applies for this visit.
  }
}
