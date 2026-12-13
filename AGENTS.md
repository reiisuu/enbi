# Enbi

Philippine-focused investing simulator and financial literacy web app.
Static React + TypeScript + Vite SPA, hosted on Azure Static Web Apps
(Free tier). Phase 1 is frontend only: no backend, no database, no LLM
calls. All state lives in the browser (`localStorage`).

## Repo settings

| Setting | Value |
|---|---|
| `<base branch>` | `main` |

## Routes

All routes are declared in `src/App.tsx` and lazy-loaded inside `Layout`.

| Route | Page | What it is |
|---|---|---|
| `/` | `src/pages/Landing.tsx` | Landing page: investing vs. betting, sourced stats, product preview |
| `/learn` | `src/pages/Learn.tsx` | Enbi Academy module catalog |
| `/learn/:moduleId` | `src/pages/ModulePlayer.tsx` | One Academy module: lessons, calculators, quiz |
| `/simulate` | `src/pages/Simulate.tsx` | Live Sandbox + Projections tabs: bank/savings/brokerage wallets, holdings, recap |
| `/market` | `src/pages/Market.tsx` | Practice Market: stocks, REITs, and funds, with Buying Power |
| `/market/:ticker` | `src/pages/StockDetail.tsx` | Detail and trade panel for one stock, REIT (uppercase ticker), or fund (lowercase fund id) |
| `*` | `src/pages/NotFound.tsx` | 404 page |

## Layout

| Thing | Home |
|---|---|
| Landing statistics and their sources | `src/data/stats.ts` |
| Academy modules and resource links | `src/data/modules.ts` |
| Fictional stocks and REITs, sectors | `src/data/stocks.ts` |
| Real PSE symbols that fictional tickers must never reuse | `src/data/pse-symbols.ts` |
| Funds and auto-invest presets | `src/data/funds.ts` |
| Savings tiers, final tax rate, rate sources | `src/data/savings.ts` |
| Macro news events | `src/data/events.ts` |
| Simulation logic (pure, integer centavos) | `src/lib/simulate.ts` |
| What-if yearly projections (decoupled from SimState) | `src/lib/projections.ts` |
| `/market/:ticker` lookup and links (`resolveInstrument`, `instrumentPath`) | `src/lib/instruments.ts` |
| Shared simulation store used by `/simulate` and `/market` | `src/hooks/useSimulation.ts` |
| `localStorage` access and keys (`enbi:*`) | `src/lib/storage.ts` |
| Brand theme tokens and chart colors | `@theme` block and `--chart-*` variables in `src/index.css`, `SERIES_COLORS` in `src/lib/chart.ts` |
| SPA fallback and headers for Azure | `public/staticwebapp.config.json` |

## State model

One `SimState` (version 6, saved under `enbi:sim:v6`) backs both the
Sandbox and the Market through `useSimulation`. Money is integer centavos;
fund holdings are integer micro-units.

- `bankBalance`: payroll / checking. Every payday credits here first.
- `savingsBalance`: protected savings. On the 1st of each month it earns
  one month of interest at the active `savingsTier` rate
  (`traditional` 0.25% or `hysa` 4.0% a year), after the 20% final
  withholding tax.
- `investingCash`: Brokerage Buying Power. Spent on stocks, REITs, and
  funds in `/market`.
- Transfers only go through the bank: `bank ↔ savings` and
  `bank ↔ investing`. There is no direct savings↔investing route.
- With `autoInvest` on, each payday routes independent `savingsAmount`
  and `brokerageAmount` (centavos, capped so their sum never exceeds
  `paydayAmount`); bank keeps the remainder. Transfers are logged.
- `savingsUnder(state, tier)` replays savings inflows (transfers into
  savings) at one tier, so the HYSA vs. traditional bank delta is
  derived, not stored.
- The ledger is the source of truth for charts, cost basis, and the
  activity log. Net worth is bank + savings + investing cash + holdings.
- `/simulate` Projections tab uses local React state + `projections.ts`
  only; switching tabs never mutates `SimState`.

## Deploy targets

estack has no Azure Static Web Apps platform file yet.

| Env | Platform | Target | Branch | URL | Health path |
|---|---|---|---|---|---|
| prod | azure-static-web-apps | `app_location: /`, `output_location: dist` | `main` | `<prod-url>` | `/` |

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

## Reporting

End every change with one section per estack stage, in this order:
Restate, Start, Build, Prove, Ship, Deploy. Under each, list what was
done in that stage. If a stage did not happen, write "Skipped" and the
reason (for example, "Not shipping yet"). Never drop a stage.
