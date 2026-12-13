# Enbi

**Turn your bets into assets.**

Enbi is a Philippine-focused investing simulator and financial literacy
web app. Phase 1 is a static MVP that runs entirely in the browser.

- `/` Landing: why investing beats betting, with PAGCOR, PSE, and BSP figures.
- `/learn` Enbi Academy: three beginner modules linking to BSP, Pag-IBIG, and PSE Academy.
  Each module opens at `/learn/:moduleId`.
- `/simulate` Payday Sandbox with two tabs:
  - **Live Sandbox** — paydays land in a Bank Account. With Auto-Invest on,
    you set independent peso amounts for Savings and Brokerage (bank keeps
    the remainder). Track net worth and share an Enbi Recap. Savings earns
    monthly interest after the 20% final withholding tax (Traditional Bank
    0.25% a year or HYSA 4.0% a year).
  - **Projections** — what-if yearly forecasts for portfolio vs. HYSA vs.
    traditional bank. Sliders stay local to this tab and never change your
    live wallets.
- `/market` Practice Market: fictional PSE-style stocks and REITs plus three
  funds. Buy whole shares of stocks and REITs, or any peso amount of a fund,
  with Brokerage Buying Power. Transfer cash from the Bank Account in the
  Live Sandbox first. Each instrument has its own page at `/market/:ticker`.

Enbi is an educational simulator. It is not financial advice. Its returns
and companies are illustrative, not historical or real.

## Develop

Requires Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm test
npm run build      # outputs dist/
npm run swa        # serve dist/ with the Azure Static Web Apps emulator on :4280
```

## Deploy

Azure Static Web Apps, with app location `/` and output location `dist`.
`public/staticwebapp.config.json` rewrites SPA routes to `/index.html`.

## License

Proprietary. See [LICENSE](LICENSE).
