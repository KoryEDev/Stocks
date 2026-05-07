# Alpha Terminal

AI-powered, hedge-fund-grade trading research terminal. Built as a single Next.js 14 app with a TypeScript core, SQLite persistence, and Anthropic Claude for narrative analysis. Yahoo Finance is used for market data (no key required).

## Highlights

- **Live dashboard** — indices, top movers, your watchlist, AI-surfaced ideas, AI portfolio summary, ticker tape, ⌘K search.
- **Hedge-Fund Strategies** — 14 one-click screens used by professional funds: Magic Formula, GARP, Quality Compounders, 12-1 Momentum, Oversold Bounce, Low Volatility, Safe Dividend, 52w Breakout, Short Squeeze, Bankruptcy-Safe Value, Acquirer's Multiple, Cash-Flow Machines, High-Beta Growth, Small-Cap Value. Plain-English taglines, a "How it works" toggle for the academic detail.
- **AI Natural-Language Screener** — type "find me cheap profitable mid-caps starting to break out" and Claude turns it into either a strategy run or a custom filter set.
- **AI Portfolio (autonomous)** — a paper-trading account run entirely by the AI: scans strategies, opens equal-weight positions with stop-losses and price targets, sells on stop, target, trailing stop, time stop, or broken thesis. Tracks cost basis, time held, strategy used, and reasoning for every action. Rebalances every 60m by default.
- **Power stock page** — TradingView-style chart with SMA20/50/200 + Bollinger overlays, indicators panel (RSI, MACD, score), AI analysis (bull/bear/catalysts/risks/PT/horizon), fundamentals, news.
- **AI Discovery engine** — every 15m it scans the universe, records snapshots, asks Claude to rank candidates, generates full analyses for the picks.
- **Manual Screener** — 12 filters + 7 quick presets for the times you want to drive yourself.
- **My Portfolio** — manual paper-trading with live mark-to-market and unrealized P/L.
- **Backtester** — SMA crossover, RSI mean reversion, 20-day breakout, buy & hold; equity curve, win rate, Sharpe, max drawdown, trade list.
- **Sector heatmap** — market-cap-weighted intraday performance.
- **Alerts** — price, % change, RSI thresholds.
- **Pools** — strategies can scan the curated universe (~130), the full S&P 500 (~500), or any of Yahoo's themed pools (most active, day gainers/losers, undervalued growth, growth tech, aggressive small caps, most shorted, undervalued large caps).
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
