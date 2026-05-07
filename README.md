# Alpha Terminal

AI-powered, hedge-fund-grade trading research terminal. Built as a single Next.js 14 app with a TypeScript core, SQLite persistence, and Anthropic Claude for narrative analysis. Yahoo Finance is used for market data (no key required).

## Highlights

- **Live dashboard** — indices, top movers, your watchlist, AI-surfaced ideas, ticker tape, ⌘K search.
- **Power stock page** — TradingView-style candle/line chart with SMA20/50/200 + Bollinger overlays, indicators panel (RSI, MACD, score), AI analysis (bull/bear/catalysts/risks/PT/horizon), fundamentals, news.
- **AI Discovery engine** — runs every 15 minutes in the background. Tracks the universe (default 130+ tickers + ETFs), records snapshots in SQLite, asks Claude to rank top candidates, then generates full-length analyses for the picks.
- **Screener** — 12 filters across price, market cap, P/E, beta, RSI, technical score, momentum.
- **Paper portfolio** — open/close positions with live mark-to-market and unrealized P/L.
- **Backtester** — SMA crossover, RSI mean reversion, 20-day breakout, buy & hold; equity curve, win rate, Sharpe, max drawdown, trade list.
- **Sector heatmap** — market-cap-weighted intraday performance.
- **Alerts** — price, % change, RSI thresholds.
- **All data persists locally** in `data/alpha.db` (SQLite WAL).

## Quick start

```bash
npm install
cp .env.example .env.local      # add ANTHROPIC_API_KEY for full AI features (optional)
npm run dev                     # http://localhost:3000
```

The app works without `ANTHROPIC_API_KEY`: AI views fall back to a transparent technical-score heuristic and the discovery engine keeps tracking the universe — Claude just isn't used for ranking & narratives.

## Architecture

```
app/                Next.js App Router pages + API routes
  api/              REST endpoints
    quote, quotes, historical, summary, news, search,
    indices, trending, screener, indicators, heatmap,
    correlations, watchlist, portfolio, alerts, alerts/check,
    backtest, signals, ai/analyze, ai/discover, discovery/status
components/
  nav/              Sidebar, top bar (⌘K search), ticker tape
  dashboard/        Indices strip, watchlist, signals, movers
  stock/            Header, chart, indicators, AI analysis, fundamentals, news
  chart/            lightweight-charts wrapper with overlays
  ui/               Panel, StatCard, Sparkline, RatingPill
lib/
  market.ts         yahoo-finance2 wrappers + caches
  indicators.ts     SMA/EMA/RSI/MACD/Bollinger/ATR/Sharpe/MDD + technical score
  ai.ts             Anthropic SDK; analyze + rank candidates with strict JSON
  discovery.ts      Background scan → metrics → AI ranking → full analyses
  screener.ts       Filter the universe across fundamentals + technicals
  backtest.ts       Strategy simulation + equity curve + metrics
  scheduler.ts      Lazy in-process scheduler (15m default)
  repositories.ts   Typed DB accessors (watchlist, positions, signals, alerts, runs)
  db.ts             better-sqlite3 + migrations
  universe.ts       Default ticker universe (override with DISCOVERY_UNIVERSE)
  types.ts          Shared types
  http.ts           ok/bad/serverError helpers
  format.ts utils.ts
data/               SQLite database lives here (gitignored)
```

## Environment

| Var | Purpose |
| --- | --- |
| `ANTHROPIC_API_KEY` | Enables Claude analysis & ranking. Optional. |
| `ANTHROPIC_MODEL` | Defaults to `claude-opus-4-7`. |
| `DISCOVERY_INTERVAL_MIN` | Background scan cadence (default 15). |
| `DISCOVERY_UNIVERSE` | Comma-separated tickers; overrides the default universe. |

## Disclaimer

Research and paper-trading only. Not investment advice. Market data is provided by Yahoo Finance via the unofficial `yahoo-finance2` library and is delayed.
