import 'server-only';
import { STRATEGIES_BY_ID, type Strategy } from './strategies';
import { getQuotes } from './market';
import { getSnapshots, type Snapshot } from './snapshot';
import { resolvePool, type PoolId } from './scanner';

export type StrategyHit = {
  symbol: string;
  name?: string;
  sector?: string | null;
  price: number | null;
  changePct: number | null;
  marketCap: number | null;
  score: number;
  reasons: string[];
  // Surface a few key metrics for the UI table.
  rsi14: number | null;
  trailingPE: number | null;
  roe: number | null;
  dividendYield: number | null;
  momentum12_1: number | null;
};

export type StrategyRunResult = {
  strategyId: string;
  pool: PoolId;
  scanned: number;
  prefiltered: number;
  matches: number;
  hits: StrategyHit[];
};

/**
 * Run a strategy: cheap pre-filter on quotes, then deep snapshot for survivors,
 * then strategy match + score + plain-language reasons.
 */
export async function runStrategy(
  id: string,
  opts: { pool?: PoolId; max?: number } = {},
): Promise<StrategyRunResult> {
  const strat: Strategy | undefined = STRATEGIES_BY_ID[id];
  if (!strat) throw new Error(`Unknown strategy: ${id}`);

  const pool = opts.pool ?? strat.defaultPool;
  const max = opts.max ?? 30;

  const tickers = await resolvePool(pool, 200);
  if (tickers.length === 0) {
    return { strategyId: id, pool, scanned: 0, prefiltered: 0, matches: 0, hits: [] };
  }

  const quotes = await getQuotes(tickers);
  const passQuotes = quotes.filter((q) => (strat.prefilter ? strat.prefilter(q) : true));
  const candidateSymbols = passQuotes.slice(0, 80).map((q) => q.symbol);

  const snapshots = await getSnapshots(candidateSymbols, { concurrency: 5 });

  const hits: StrategyHit[] = [];
  for (const s of snapshots) {
    if (!strat.match(s)) continue;
    const score = clampScore(strat.score(s));
    hits.push({
      symbol: s.symbol,
      name: s.name,
      sector: s.sector,
      price: s.quote.price ?? null,
      changePct: s.quote.changePct ?? null,
      marketCap: s.metrics.marketCap,
      score,
      reasons: strat.reasons(s),
      rsi14: s.metrics.rsi14,
      trailingPE: s.metrics.trailingPE,
      roe: s.metrics.roe,
      dividendYield: s.metrics.dividendYield,
      momentum12_1: s.metrics.momentum12_1,
    });
  }

  hits.sort((a, b) => b.score - a.score);

  return {
    strategyId: id,
    pool,
    scanned: tickers.length,
    prefiltered: candidateSymbols.length,
    matches: hits.length,
    hits: hits.slice(0, max),
  };
}

function clampScore(n: number): number {
  if (!isFinite(n)) return 50;
  return Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * Snapshot-aware match against an already-fetched snapshot — used by the
 * AI Portfolio Manager which evaluates many strategies per symbol cheaply.
 */
export function matchSnapshot(
  strategyId: string,
  s: Snapshot,
): { match: boolean; score: number; reasons: string[] } | null {
  const strat = STRATEGIES_BY_ID[strategyId];
  if (!strat) return null;
  const match = strat.match(s);
  return {
    match,
    score: clampScore(strat.score(s)),
    reasons: match ? strat.reasons(s) : [],
  };
}
