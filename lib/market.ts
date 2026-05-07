import 'server-only';
import YahooFinance from 'yahoo-finance2';
import type { Candle, Quote } from './types';
import { chunk, sleep } from './utils';

const yahooFinance = new YahooFinance();
type YFQuote = Awaited<ReturnType<typeof yahooFinance.quote>>;

const QUOTE_TTL_MS = 15_000;
const HIST_TTL_MS = 5 * 60_000;
const SUMMARY_TTL_MS = 10 * 60_000;

type Cached<T> = { value: T; expires: number };

class TtlCache<T> {
  private store = new Map<string, Cached<T>>();
  get(key: string): T | undefined {
    const v = this.store.get(key);
    if (!v) return undefined;
    if (Date.now() > v.expires) {
      this.store.delete(key);
      return undefined;
    }
    return v.value;
  }
  set(key: string, value: T, ttl: number) {
    this.store.set(key, { value, expires: Date.now() + ttl });
  }
  invalidate(key?: string) {
    if (key) this.store.delete(key);
    else this.store.clear();
  }
}

const quoteCache = new TtlCache<Quote>();
const histCache = new TtlCache<Candle[]>();
const summaryCache = new TtlCache<any>();
const searchCache = new TtlCache<{ symbol: string; name: string; exchange?: string; type?: string }[]>();

function mapQuote(q: YFQuote): Quote {
  const anyQ = q as any;
  return {
    symbol: anyQ.symbol,
    shortName: anyQ.shortName,
    longName: anyQ.longName,
    exchange: anyQ.fullExchangeName ?? anyQ.exchange,
    currency: anyQ.currency,
    price: anyQ.regularMarketPrice ?? null,
    change: anyQ.regularMarketChange ?? null,
    changePct: anyQ.regularMarketChangePercent ?? null,
    prevClose: anyQ.regularMarketPreviousClose ?? null,
    open: anyQ.regularMarketOpen ?? null,
    dayLow: anyQ.regularMarketDayLow ?? null,
    dayHigh: anyQ.regularMarketDayHigh ?? null,
    volume: anyQ.regularMarketVolume ?? null,
    avgVolume: anyQ.averageDailyVolume3Month ?? anyQ.averageDailyVolume10Day ?? null,
    marketCap: anyQ.marketCap ?? null,
    fiftyTwoWeekLow: anyQ.fiftyTwoWeekLow ?? null,
    fiftyTwoWeekHigh: anyQ.fiftyTwoWeekHigh ?? null,
    trailingPE: anyQ.trailingPE ?? null,
    forwardPE: anyQ.forwardPE ?? null,
    trailingEps: anyQ.epsTrailingTwelveMonths ?? null,
    dividendYield: anyQ.trailingAnnualDividendYield ?? anyQ.dividendYield ?? null,
    beta: anyQ.beta ?? null,
    sector: anyQ.sector ?? null,
    industry: anyQ.industry ?? null,
    marketState: anyQ.marketState,
    postMarketPrice: anyQ.postMarketPrice ?? null,
    postMarketChangePct: anyQ.postMarketChangePercent ?? null,
  };
}

export async function getQuote(symbol: string): Promise<Quote | null> {
  const sym = symbol.toUpperCase();
  const cached = quoteCache.get(sym);
  if (cached) return cached;
  try {
    const q = await yahooFinance.quote(sym);
    if (!q) return null;
    const mapped = mapQuote(q as YFQuote);
    quoteCache.set(sym, mapped, QUOTE_TTL_MS);
    return mapped;
  } catch (err) {
    console.error('[market] getQuote failed', sym, err);
    return null;
  }
}

export async function getQuotes(symbols: string[]): Promise<Quote[]> {
  const wanted = Array.from(new Set(symbols.map((s) => s.toUpperCase())));
  const out: Quote[] = [];
  const missing: string[] = [];
  for (const s of wanted) {
    const c = quoteCache.get(s);
    if (c) out.push(c);
    else missing.push(s);
  }
  if (missing.length === 0) return out;

  // Yahoo accepts batched quote requests; chunk to avoid URL bloat.
  for (const group of chunk(missing, 40)) {
    try {
      const res = await yahooFinance.quote(group);
      const list = Array.isArray(res) ? res : [res];
      for (const q of list) {
        if (!q) continue;
        const mapped = mapQuote(q as YFQuote);
        quoteCache.set(mapped.symbol, mapped, QUOTE_TTL_MS);
        out.push(mapped);
      }
    } catch (err) {
      console.error('[market] getQuotes batch failed', group, err);
    }
    await sleep(60);
  }
  // Preserve requested order
  const map = new Map(out.map((q) => [q.symbol, q]));
  return wanted.map((s) => map.get(s)).filter((x): x is Quote => !!x);
}

export type Range = '1d' | '5d' | '1mo' | '3mo' | '6mo' | '1y' | '2y' | '5y' | '10y' | 'max';
export type Interval = '1m' | '2m' | '5m' | '15m' | '30m' | '60m' | '1d' | '1wk' | '1mo';

function rangeToPeriod1(range: Range): Date {
  const now = Date.now();
  const day = 86400_000;
  const map: Record<Range, number> = {
    '1d': 1 * day,
    '5d': 5 * day,
    '1mo': 31 * day,
    '3mo': 93 * day,
    '6mo': 186 * day,
    '1y': 366 * day,
    '2y': 732 * day,
    '5y': 5 * 366 * day,
    '10y': 10 * 366 * day,
    max: 30 * 366 * day,
  };
  return new Date(now - map[range]);
}

export async function getHistorical(
  symbol: string,
  range: Range = '1y',
  interval: Interval = '1d',
): Promise<Candle[]> {
  const sym = symbol.toUpperCase();
  const key = `${sym}:${range}:${interval}`;
  const cached = histCache.get(key);
  if (cached) return cached;

  try {
    const period1 = rangeToPeriod1(range);
    const rows = await yahooFinance.chart(sym, {
      period1,
      interval: interval as any,
    });
    const quotes = (rows as any).quotes ?? [];
    const candles: Candle[] = quotes
      .map((r: any) => ({
        date: r.date instanceof Date ? r.date.toISOString() : new Date(r.date).toISOString(),
        open: r.open,
        high: r.high,
        low: r.low,
        close: r.close,
        adjClose: r.adjclose ?? r.close,
        volume: r.volume ?? 0,
      }))
      .filter((c: Candle) => isFinite(c.close) && isFinite(c.open));
    histCache.set(key, candles, HIST_TTL_MS);
    return candles;
  } catch (err) {
    console.error('[market] getHistorical failed', sym, err);
    return [];
  }
}

export async function getSummary(symbol: string): Promise<any | null> {
  const sym = symbol.toUpperCase();
  const cached = summaryCache.get(sym);
  if (cached) return cached;
  try {
    const summary = await yahooFinance.quoteSummary(sym, {
      modules: [
        'assetProfile',
        'summaryDetail',
        'financialData',
        'defaultKeyStatistics',
        'price',
        'earnings',
        'earningsTrend',
        'recommendationTrend',
        'upgradeDowngradeHistory',
        'majorHoldersBreakdown',
        'institutionOwnership',
      ],
    });
    summaryCache.set(sym, summary, SUMMARY_TTL_MS);
    return summary;
  } catch (err) {
    console.error('[market] getSummary failed', sym, err);
    return null;
  }
}

export async function getNews(
  symbol: string,
  count = 12,
): Promise<{ title: string; link: string; publisher?: string; published?: string; thumbnail?: string }[]> {
  try {
    const res = await yahooFinance.search(symbol, { newsCount: count, quotesCount: 0 });
    return (res.news ?? []).map((n: any) => ({
      title: n.title,
      link: n.link,
      publisher: n.publisher,
      published: n.providerPublishTime ? new Date(n.providerPublishTime * 1000).toISOString() : undefined,
      thumbnail: n.thumbnail?.resolutions?.[0]?.url,
    }));
  } catch (err) {
    console.error('[market] getNews failed', symbol, err);
    return [];
  }
}

export async function searchSymbols(
  q: string,
  limit = 10,
): Promise<{ symbol: string; name: string; exchange?: string; type?: string }[]> {
  if (!q.trim()) return [];
  const key = `${q.toLowerCase()}:${limit}`;
  const cached = searchCache.get(key);
  if (cached) return cached;
  try {
    const res = await yahooFinance.search(q, { quotesCount: limit, newsCount: 0 });
    const out = (res.quotes ?? [])
      .filter((r: any) => r.symbol)
      .map((r: any) => ({
        symbol: r.symbol,
        name: r.shortname ?? r.longname ?? r.symbol,
        exchange: r.exchange,
        type: r.quoteType,
      }));
    searchCache.set(key, out, 60_000);
    return out;
  } catch (err) {
    console.error('[market] searchSymbols failed', q, err);
    return [];
  }
}

// Derive a few canonical "trending now" tickers — a blend of the most-active US equities
// and the configured universe. We compute on quotes already in cache or fetch a small batch.
export async function getTrending(): Promise<Quote[]> {
  try {
    const res = await yahooFinance.trendingSymbols('US', { count: 12 });
    const symbols = (res.quotes ?? []).map((q: any) => q.symbol);
    if (!symbols.length) return [];
    return await getQuotes(symbols);
  } catch (err) {
    console.error('[market] getTrending failed', err);
    return [];
  }
}

export function clearMarketCaches() {
  quoteCache.invalidate();
  histCache.invalidate();
  summaryCache.invalidate();
  searchCache.invalidate();
}
