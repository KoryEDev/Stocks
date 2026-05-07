import 'server-only';
import YahooFinance from 'yahoo-finance2';
import { getQuotes } from './market';
import { getUniverse } from './universe';
import { SP500 } from './sp500';
import { uniq } from './utils';

export { ALL_POOL_IDS, POOL_LABELS, type PoolId } from './pools';
import type { PoolId } from './pools';

const yf = new YahooFinance();

const yahooScreenerCache = new Map<string, { tickers: string[]; expires: number }>();

export async function resolvePool(pool: PoolId, count = 100): Promise<string[]> {
  if (pool === 'curated') return getUniverse().filter((s) => !s.startsWith('^'));
  if (pool === 'sp500') return [...SP500];

  const scrIds = pool.replace(/^yahoo:/, '');
  const cached = yahooScreenerCache.get(scrIds);
  if (cached && cached.expires > Date.now()) return cached.tickers;

  try {
    const res = await yf.screener({ scrIds: scrIds as any, count, region: 'US', lang: 'en-US' });
    const raw = ((res as any).quotes ?? [])
      .map((q: any) => (typeof q?.symbol === 'string' ? q.symbol : null))
      .filter((s: string | null): s is string => !!s);
    const tickers: string[] = uniq<string>(raw);
    yahooScreenerCache.set(scrIds, { tickers, expires: Date.now() + 5 * 60_000 });
    return tickers;
  } catch (err) {
    console.error('[scanner] yahoo screener failed', scrIds, err);
    // Fall back to curated so the UI never dead-ends.
    return getUniverse().filter((s) => !s.startsWith('^'));
  }
}

/**
 * Cheap pre-filter that operates on quote-only data (no historical fetch needed).
 * Strategies use this to narrow ~500 candidates → ~30 survivors before the
 * expensive snapshot fetch (history + summary).
 */
export async function quickFilter(
  pool: PoolId,
  predicate: (q: import('./types').Quote) => boolean,
  max: number = 60,
): Promise<string[]> {
  const tickers = await resolvePool(pool, 200);
  if (tickers.length === 0) return [];
  const quotes = await getQuotes(tickers);
  return quotes.filter(predicate).slice(0, max).map((q) => q.symbol);
}
