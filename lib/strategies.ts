import type { Snapshot } from './snapshot';
import type { PoolId } from './pools';
import type { Quote } from './types';

export type StrategyCategory =
  | 'value'
  | 'quality'
  | 'growth'
  | 'momentum'
  | 'mean_reversion'
  | 'income'
  | 'special';

export type Strategy = {
  id: string;
  name: string;             // Plain English label
  category: StrategyCategory;
  tagline: string;          // Plain English one-liner
  detail: string;           // What pros call it + the math
  source?: string;          // Attribution
  defaultPool: PoolId;      // Where to scan by default
  // Cheap pre-filter using only the quote (no historical fetch).
  prefilter?: (q: Quote) => boolean;
  // Final match gate using the full snapshot.
  match: (s: Snapshot) => boolean;
  // 0–100 ranking score among matches (higher is better).
  score: (s: Snapshot) => number;
  // Plain-English bullets explaining why this stock matched.
  reasons: (s: Snapshot) => string[];
};

const baseLiquidityFilter = (q: Quote) =>
  (q.price ?? 0) >= 5 &&
  (q.marketCap ?? 0) >= 5e8 &&
  (q.avgVolume ?? 0) >= 5e5;

const fmtPct = (v: number | null | undefined, d = 1) =>
  v == null || !isFinite(v) ? '—' : `${(v * 100).toFixed(d)}%`;
const fmtNum = (v: number | null | undefined, d = 2) =>
  v == null || !isFinite(v) ? '—' : v.toFixed(d);

// ---------------- Strategy registry ----------------

export const STRATEGIES: Strategy[] = [
  {
    id: 'cheap_and_profitable',
    name: 'Cheap & Profitable',
    category: 'value',
    tagline: 'Companies trading cheap relative to their earnings power.',
    detail:
      'Greenblatt\'s Magic Formula: rank by earnings yield (1/PE) and return on capital, then take the top names. We require positive PE, ROE > 12%, and a reasonable PE.',
    source: 'Joel Greenblatt — The Little Book That Beats the Market',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q) && (q.trailingPE ?? 0) > 0 && (q.trailingPE ?? 99) < 25,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.trailingPE ?? 99) > 0 &&
        (m.trailingPE ?? 99) < 25 &&
        (m.roe ?? 0) > 0.12 &&
        (m.earningsYield ?? 0) > 0.05
      );
    },
    score: (s) => Math.round(((s.metrics.earningsYield ?? 0) * 200 + (s.metrics.roe ?? 0) * 200) / 2),
    reasons: (s) => [
      `Earnings yield ${fmtPct(s.metrics.earningsYield)} (P/E ${fmtNum(s.metrics.trailingPE)})`,
      `Return on equity ${fmtPct(s.metrics.roe)}`,
      s.metrics.fcfYield != null ? `Free cash flow yield ${fmtPct(s.metrics.fcfYield)}` : '',
    ].filter(Boolean),
  },

  {
    id: 'quality_at_fair_price',
    name: 'Quality at a Fair Price',
    category: 'growth',
    tagline: 'Growing businesses you don\'t have to overpay for.',
    detail:
      'GARP (Growth At a Reasonable Price): PEG < 1.5, revenue growth > 10%, ROE > 12%. Avoids speculative names with no earnings.',
    source: 'Peter Lynch — One Up On Wall Street',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.pegRatio ?? 99) < 1.5 &&
        (m.pegRatio ?? -1) > 0 &&
        (m.revenueGrowth ?? 0) > 0.10 &&
        (m.roe ?? 0) > 0.12
      );
    },
    score: (s) => {
      const m = s.metrics;
      const peg = m.pegRatio ?? 1.5;
      const peg_score = Math.max(0, (1.5 - peg) / 1.5) * 50;
      const grow = Math.min(0.4, m.revenueGrowth ?? 0) * 100;
      const roe = Math.min(0.3, m.roe ?? 0) * 50;
      return Math.round(peg_score + grow + roe);
    },
    reasons: (s) => [
      `PEG ratio ${fmtNum(s.metrics.pegRatio)} (under 1.5 = reasonable)`,
      `Revenue growth ${fmtPct(s.metrics.revenueGrowth)}`,
      `Return on equity ${fmtPct(s.metrics.roe)}`,
    ],
  },

  {
    id: 'quality_compounders',
    name: 'Quality Compounders',
    category: 'quality',
    tagline: 'Best-in-class businesses that keep getting better.',
    detail:
      'Quality factor: high ROE, fat gross margins, low debt, positive free cash flow. Inspired by Piotroski F-score and the academic quality factor (Asness/Frazzini/Pedersen).',
    source: 'Piotroski (2000); Asness, Frazzini & Pedersen — Quality Minus Junk',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => (s.metrics.qualityScore ?? 0) >= 7,
    score: (s) => Math.round(((s.metrics.qualityScore ?? 0) / 9) * 100),
    reasons: (s) => [
      `Quality score ${s.metrics.qualityScore ?? '—'}/9`,
      `ROE ${fmtPct(s.metrics.roe)}, gross margin ${fmtPct(s.metrics.grossMargin)}`,
      `Free cash flow positive · debt manageable`,
    ],
  },

  {
    id: 'strong_momentum',
    name: 'Strong Momentum',
    category: 'momentum',
    tagline: 'Stocks that have been winning all year — and aren\'t exhausted yet.',
    detail:
      'Academic momentum factor: rank by 12-month return excluding the most recent month (12-1 momentum), then keep names not yet overbought (RSI < 75).',
    source: 'Jegadeesh & Titman (1993)',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q) && (q.changePct ?? -100) > -5,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.momentum12_1 ?? 0) > 0.20 &&
        (m.rsi14 ?? 0) < 78 &&
        (m.distFrom52wHigh ?? 1) < 0.20
      );
    },
    score: (s) => {
      const m = s.metrics;
      return Math.round(
        Math.min(100, Math.max(0, (m.momentum12_1 ?? 0) * 200 + 30 - (m.distFrom52wHigh ?? 0) * 100)),
      );
    },
    reasons: (s) => [
      `12-1 month return ${fmtPct(s.metrics.momentum12_1)}`,
      `Within ${fmtPct(s.metrics.distFrom52wHigh)} of 52-week high`,
      `RSI ${fmtNum(s.metrics.rsi14)} (under 78 = not yet exhausted)`,
    ],
  },

  {
    id: 'oversold_bounce',
    name: 'Oversold Quality Bounce',
    category: 'mean_reversion',
    tagline: 'Strong companies that just got hit and are due for a bounce.',
    detail:
      'Mean reversion on quality names: 14-day RSI under 35, but the long-term trend (1Y return) is still positive and the business is profitable.',
    source: 'Connors RSI mean-reversion + quality overlay',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.rsi14 ?? 100) < 35 &&
        (m.momentum12m ?? -1) > -0.15 &&
        (m.roe ?? 0) > 0.08 &&
        (m.operatingMargin ?? 0) > 0
      );
    },
    score: (s) => {
      const r = s.metrics.rsi14 ?? 50;
      const oversold = Math.max(0, (40 - r) / 40) * 60;
      const quality = Math.min(20, (s.metrics.roe ?? 0) * 100);
      const trend = ((s.metrics.momentum12m ?? 0) + 0.2) * 50;
      return Math.round(Math.min(100, oversold + quality + trend));
    },
    reasons: (s) => [
      `RSI ${fmtNum(s.metrics.rsi14)} — oversold short-term`,
      `1Y return ${fmtPct(s.metrics.momentum12m)} — long-term trend intact`,
      `ROE ${fmtPct(s.metrics.roe)} · operating margin ${fmtPct(s.metrics.operatingMargin)}`,
    ],
  },

  {
    id: 'low_volatility',
    name: 'Low-Volatility Defense',
    category: 'special',
    tagline: 'Steady-Eddie names with smooth returns and a dividend.',
    detail:
      'Low-volatility anomaly: less-volatile stocks have historically outperformed risk-adjusted. Filters: beta < 0.85, annualized vol < 22%, dividend yield > 1.5%.',
    source: 'Frazzini & Pedersen — Betting Against Beta',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q) && (q.beta ?? 99) < 1.0,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.beta ?? 99) < 0.85 &&
        (m.annualizedVol ?? 99) < 0.22 &&
        (m.dividendYield ?? 0) > 0.015
      );
    },
    score: (s) => {
      const m = s.metrics;
      const beta_score = Math.max(0, 1 - (m.beta ?? 1)) * 50;
      const vol_score = Math.max(0, 0.3 - (m.annualizedVol ?? 0.3)) * 200;
      const yld = Math.min(0.06, m.dividendYield ?? 0) * 500;
      return Math.round(Math.min(100, beta_score + vol_score + yld));
    },
    reasons: (s) => [
      `Beta ${fmtNum(s.metrics.beta)} — less reactive than market`,
      `Annualized vol ${fmtPct(s.metrics.annualizedVol)}`,
      `Dividend yield ${fmtPct(s.metrics.dividendYield, 2)}`,
    ],
  },

  {
    id: 'safe_dividend',
    name: 'Safe Dividend Income',
    category: 'income',
    tagline: 'Reliable dividends with healthy payout ratios.',
    detail:
      'Yield ≥ 2.5% with payout ratio ≤ 70% (room to keep paying), debt/equity not stretched, and positive free cash flow to fund the dividend.',
    source: 'Dividend Aristocrats methodology',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q) && (q.dividendYield ?? 0) > 0.02,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.dividendYield ?? 0) >= 0.025 &&
        (m.payoutRatio ?? 99) <= 0.7 &&
        (m.payoutRatio ?? -1) > 0 &&
        (m.freeCashflow ?? 0) > 0 &&
        (m.debtToEquity ?? 999) < 200
      );
    },
    score: (s) => {
      const m = s.metrics;
      const y = Math.min(0.07, m.dividendYield ?? 0) * 1000;
      const payout = Math.max(0, 1 - (m.payoutRatio ?? 1)) * 30;
      return Math.round(Math.min(100, y + payout));
    },
    reasons: (s) => [
      `Dividend yield ${fmtPct(s.metrics.dividendYield, 2)}`,
      `Payout ratio ${fmtPct(s.metrics.payoutRatio)} — sustainable`,
      `Free cash flow positive`,
    ],
  },

  {
    id: 'breakout_strength',
    name: '52-Week Breakout',
    category: 'momentum',
    tagline: 'Names blasting through year-long highs on heavy volume.',
    detail:
      'Within 3% of 52-week high, RSI 55–80, volume of recent 5 days at least 1.2× the 60-day average. Used by trend-followers and CANSLIM-style traders.',
    source: 'George & Hwang (2004) — 52-week high anomaly',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.distFrom52wHigh ?? 1) <= 0.03 &&
        (m.rsi14 ?? 100) >= 55 &&
        (m.rsi14 ?? 100) <= 80 &&
        (m.volumeSpike ?? 0) >= 1.2
      );
    },
    score: (s) => {
      const m = s.metrics;
      const close = (1 - (m.distFrom52wHigh ?? 0.05)) * 50;
      const vol = Math.min(2, m.volumeSpike ?? 1) * 25;
      return Math.round(Math.min(100, close + vol));
    },
    reasons: (s) => [
      `Within ${fmtPct(s.metrics.distFrom52wHigh)} of 52-week high`,
      `Volume spike ${fmtNum(s.metrics.volumeSpike)}× average`,
      `RSI ${fmtNum(s.metrics.rsi14)} — momentum confirmed`,
    ],
  },

  {
    id: 'short_squeeze',
    name: 'Short Squeeze Setup',
    category: 'special',
    tagline: 'Heavily shorted stocks starting to grind higher.',
    detail:
      'Short interest > 10% of float, 1-month return positive, RSI 50–75 (strength but not blow-off), price above 50-day SMA.',
    defaultPool: 'yahoo:most_shorted_stocks',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.shortPercentOfFloat ?? 0) > 0.10 &&
        (m.momentum1m ?? -1) > 0 &&
        (m.rsi14 ?? 100) >= 50 &&
        (m.rsi14 ?? 100) <= 78 &&
        s.metrics.techScore >= 55
      );
    },
    score: (s) => {
      const m = s.metrics;
      const sh = Math.min(0.5, m.shortPercentOfFloat ?? 0) * 120;
      const mo = Math.max(0, m.momentum1m ?? 0) * 200;
      return Math.round(Math.min(100, sh + mo));
    },
    reasons: (s) => [
      `Short interest ${fmtPct(s.metrics.shortPercentOfFloat)} of float`,
      `1-month return ${fmtPct(s.metrics.momentum1m)}`,
      `Above 50-day SMA, RSI ${fmtNum(s.metrics.rsi14)}`,
    ],
  },

  {
    id: 'safe_value',
    name: 'Bankruptcy-Safe Value',
    category: 'value',
    tagline: 'Cheap stocks that aren\'t cheap because they\'re going broke.',
    detail:
      'Composite Altman-Z-style safety score plus value: P/B < 2.5, current ratio > 1.5, positive operating margin and free cash flow.',
    source: 'Altman Z-Score (1968) + Graham value',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q) && (q.trailingPE ?? 0) > 0,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.priceToBook ?? 99) < 2.5 &&
        (m.currentRatio ?? 0) > 1.5 &&
        (m.operatingMargin ?? -1) > 0 &&
        (m.freeCashflow ?? 0) > 0 &&
        (m.safetyScore ?? 0) > 60
      );
    },
    score: (s) => Math.round(s.metrics.safetyScore ?? 50),
    reasons: (s) => [
      `Price/Book ${fmtNum(s.metrics.priceToBook)} — value`,
      `Safety score ${fmtNum(s.metrics.safetyScore, 0)}/100`,
      `Current ratio ${fmtNum(s.metrics.currentRatio)}, FCF positive`,
    ],
  },

  {
    id: 'cheap_takeover_target',
    name: 'Acquirer\'s Multiple',
    category: 'value',
    tagline: 'The cheapest names by what an acquirer would pay.',
    detail:
      'EV/EBITDA below 9, free cash flow positive, debt manageable. Often used by activist and PE-style funds when hunting for buyout candidates.',
    source: 'Tobias Carlisle — The Acquirer\'s Multiple',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.evToEbitda ?? 99) < 9 &&
        (m.evToEbitda ?? 0) > 0 &&
        (m.freeCashflow ?? 0) > 0 &&
        (m.debtToEquity ?? 999) < 200
      );
    },
    score: (s) => {
      const ev = s.metrics.evToEbitda ?? 12;
      const cheap = Math.max(0, (12 - ev) / 12) * 70;
      const fcfy = Math.min(0.15, s.metrics.fcfYield ?? 0) * 200;
      return Math.round(Math.min(100, cheap + fcfy));
    },
    reasons: (s) => [
      `EV/EBITDA ${fmtNum(s.metrics.evToEbitda)} (under 9 = cheap on takeover math)`,
      `Free cash flow yield ${fmtPct(s.metrics.fcfYield)}`,
      `Debt manageable, business is cash-generative`,
    ],
  },

  {
    id: 'cashflow_machines',
    name: 'Cash-Flow Machines',
    category: 'quality',
    tagline: 'Companies throwing off serious free cash relative to their size.',
    detail:
      'Free cash flow yield (FCF / market cap) > 6%, with positive operating margin and reasonable debt. The simplest way to find genuinely cash-generative businesses.',
    defaultPool: 'sp500',
    prefilter: (q) => baseLiquidityFilter(q),
    match: (s) => {
      const m = s.metrics;
      return (
        (m.fcfYield ?? 0) > 0.06 &&
        (m.operatingMargin ?? 0) > 0.05 &&
        (m.debtToEquity ?? 999) < 250
      );
    },
    score: (s) => Math.round(Math.min(100, (s.metrics.fcfYield ?? 0) * 700)),
    reasons: (s) => [
      `Free cash flow yield ${fmtPct(s.metrics.fcfYield)}`,
      `Operating margin ${fmtPct(s.metrics.operatingMargin)}`,
      `Healthy debt profile`,
    ],
  },

  {
    id: 'high_beta_growth',
    name: 'High-Beta Growth',
    category: 'growth',
    tagline: 'Aggressive movers riding a strong tape — for offense in bull markets.',
    detail:
      'Beta > 1.3, 6-month return > 15%, revenue growth > 15%, RSI 50–80. High return potential, high drawdown risk.',
    defaultPool: 'yahoo:growth_technology_stocks',
    prefilter: (q) => baseLiquidityFilter(q) && (q.beta ?? 0) > 1.2,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.beta ?? 0) > 1.3 &&
        (m.momentum6m ?? 0) > 0.15 &&
        ((m.revenueGrowth ?? 0) > 0.15 || (m.earningsGrowth ?? 0) > 0.20) &&
        (m.rsi14 ?? 100) <= 80
      );
    },
    score: (s) => {
      const m = s.metrics;
      const mo = Math.min(1, m.momentum6m ?? 0) * 50;
      const grow = Math.min(0.5, m.revenueGrowth ?? 0) * 80;
      return Math.round(Math.min(100, mo + grow));
    },
    reasons: (s) => [
      `Beta ${fmtNum(s.metrics.beta)} · 6M return ${fmtPct(s.metrics.momentum6m)}`,
      `Revenue growth ${fmtPct(s.metrics.revenueGrowth)}`,
      `Trend strong, not yet exhausted`,
    ],
  },

  {
    id: 'small_cap_value',
    name: 'Small-Cap Value',
    category: 'value',
    tagline: 'The original Fama-French alpha: cheap small caps.',
    detail:
      'Market cap $300M–$10B, P/B < 2, P/E < 18, ROE positive. Smaller, cheaper, more volatile — but historically a high-return factor.',
    source: 'Fama & French — SMB & HML factors',
    defaultPool: 'yahoo:aggressive_small_caps',
    prefilter: (q) =>
      (q.price ?? 0) >= 5 &&
      (q.avgVolume ?? 0) >= 2e5 &&
      (q.marketCap ?? 0) >= 3e8 &&
      (q.marketCap ?? 0) <= 1e10,
    match: (s) => {
      const m = s.metrics;
      return (
        (m.priceToBook ?? 99) < 2 &&
        (m.trailingPE ?? 99) > 0 &&
        (m.trailingPE ?? 99) < 18 &&
        (m.roe ?? -1) > 0
      );
    },
    score: (s) => {
      const m = s.metrics;
      const v = Math.max(0, (2 - (m.priceToBook ?? 2)) / 2) * 50;
      const e = Math.max(0, (18 - (m.trailingPE ?? 18)) / 18) * 30;
      const q = Math.min(0.3, m.roe ?? 0) * 100;
      return Math.round(Math.min(100, v + e + q));
    },
    reasons: (s) => [
      `Price/Book ${fmtNum(s.metrics.priceToBook)} · P/E ${fmtNum(s.metrics.trailingPE)}`,
      `Market cap ${fmtMcap(s.metrics.marketCap)}`,
      `ROE ${fmtPct(s.metrics.roe)}`,
    ],
  },
];

function fmtMcap(v: number | null) {
  if (v == null) return '—';
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return `$${v.toFixed(0)}`;
}

export const STRATEGIES_BY_ID: Record<string, Strategy> = Object.fromEntries(
  STRATEGIES.map((s) => [s.id, s]),
);

// Public listing without functions, safe to send to the browser.
export type StrategyListing = Pick<
  Strategy,
  'id' | 'name' | 'category' | 'tagline' | 'detail' | 'source' | 'defaultPool'
>;

export function listStrategies(): StrategyListing[] {
  return STRATEGIES.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    tagline: s.tagline,
    detail: s.detail,
    source: s.source,
    defaultPool: s.defaultPool,
  }));
}
