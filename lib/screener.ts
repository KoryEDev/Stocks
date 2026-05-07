import 'server-only';
import { getQuotes, getHistorical } from './market';
import { rsi, technicalScore, pctChange } from './indicators';
import { getUniverse } from './universe';
import type { Quote } from './types';

export type ScreenerFilters = {
  symbols?: string[];
  minPrice?: number;
  maxPrice?: number;
  minMarketCap?: number;
  maxMarketCap?: number;
  minPE?: number;
  maxPE?: number;
  minBeta?: number;
  maxBeta?: number;
  minDividendYield?: number;
  minRsi?: number;
  maxRsi?: number;
  minTechScore?: number;
  min1mReturn?: number;
  max1mReturn?: number;
  sectors?: string[];
};

export type ScreenerRow = {
  symbol: string;
  name?: string;
  sector?: string | null;
  price: number | null;
  changePct: number | null;
  marketCap: number | null;
  trailingPE: number | null;
  beta: number | null;
  dividendYield: number | null;
  rsi14: number | null;
  techScore: number;
  ret1m: number | null;
  ret3m: number | null;
  ret12m: number | null;
  volume: number | null;
  avgVolume: number | null;
};

export async function runScreener(filters: ScreenerFilters): Promise<ScreenerRow[]> {
  const symbols =
    filters.symbols && filters.symbols.length > 0
      ? Array.from(new Set(filters.symbols.map((s) => s.toUpperCase())))
      : getUniverse();

  const quotes = await getQuotes(symbols);

  const rows = await Promise.all(
    quotes.map(async (q): Promise<ScreenerRow | null> => {
      try {
        const candles = await getHistorical(q.symbol, '1y', '1d');
        if (candles.length < 30) return rowFromQuoteOnly(q);
        const closes = candles.map((c) => c.close);
        const highs = candles.map((c) => c.high);
        const lows = candles.map((c) => c.low);
        const r = rsi(closes, 14);
        const lastRsi = r[r.length - 1];
        const ts = technicalScore(closes, highs, lows).score;
        const last = closes[closes.length - 1];
        const ret1m = closes.length >= 22 ? pctChange(closes[closes.length - 22], last) : null;
        const ret3m = closes.length >= 64 ? pctChange(closes[closes.length - 64], last) : null;
        const ret12m = closes.length >= 252 ? pctChange(closes[closes.length - 252], last) : null;
        return {
          symbol: q.symbol,
          name: q.shortName ?? q.longName,
          sector: q.sector ?? null,
          price: q.price ?? null,
          changePct: q.changePct ?? null,
          marketCap: q.marketCap ?? null,
          trailingPE: q.trailingPE ?? null,
          beta: q.beta ?? null,
          dividendYield: q.dividendYield ?? null,
          rsi14: isFinite(lastRsi) ? lastRsi : null,
          techScore: ts,
          ret1m,
          ret3m,
          ret12m,
          volume: q.volume ?? null,
          avgVolume: q.avgVolume ?? null,
        };
      } catch {
        return rowFromQuoteOnly(q);
      }
    }),
  );

  const filtered = rows.filter((r): r is ScreenerRow => !!r).filter((r) => match(r, filters));
  // Sort by tech score desc, then 1m return desc
  filtered.sort((a, b) => {
    if (b.techScore !== a.techScore) return b.techScore - a.techScore;
    return (b.ret1m ?? -1) - (a.ret1m ?? -1);
  });
  return filtered;
}

function rowFromQuoteOnly(q: Quote): ScreenerRow {
  return {
    symbol: q.symbol,
    name: q.shortName ?? q.longName,
    sector: q.sector ?? null,
    price: q.price ?? null,
    changePct: q.changePct ?? null,
    marketCap: q.marketCap ?? null,
    trailingPE: q.trailingPE ?? null,
    beta: q.beta ?? null,
    dividendYield: q.dividendYield ?? null,
    rsi14: null,
    techScore: 50,
    ret1m: null,
    ret3m: null,
    ret12m: null,
    volume: q.volume ?? null,
    avgVolume: q.avgVolume ?? null,
  };
}

function match(r: ScreenerRow, f: ScreenerFilters): boolean {
  if (f.minPrice != null && (r.price == null || r.price < f.minPrice)) return false;
  if (f.maxPrice != null && (r.price == null || r.price > f.maxPrice)) return false;
  if (f.minMarketCap != null && (r.marketCap == null || r.marketCap < f.minMarketCap)) return false;
  if (f.maxMarketCap != null && (r.marketCap == null || r.marketCap > f.maxMarketCap)) return false;
  if (f.minPE != null && (r.trailingPE == null || r.trailingPE < f.minPE)) return false;
  if (f.maxPE != null && (r.trailingPE == null || r.trailingPE > f.maxPE)) return false;
  if (f.minBeta != null && (r.beta == null || r.beta < f.minBeta)) return false;
  if (f.maxBeta != null && (r.beta == null || r.beta > f.maxBeta)) return false;
  if (f.minDividendYield != null && (r.dividendYield ?? 0) < f.minDividendYield) return false;
  if (f.minRsi != null && (r.rsi14 == null || r.rsi14 < f.minRsi)) return false;
  if (f.maxRsi != null && (r.rsi14 == null || r.rsi14 > f.maxRsi)) return false;
  if (f.minTechScore != null && r.techScore < f.minTechScore) return false;
  if (f.min1mReturn != null && (r.ret1m == null || r.ret1m < f.min1mReturn)) return false;
  if (f.max1mReturn != null && (r.ret1m == null || r.ret1m > f.max1mReturn)) return false;
  if (f.sectors && f.sectors.length > 0) {
    if (!r.sector || !f.sectors.map((s) => s.toLowerCase()).includes(r.sector.toLowerCase())) return false;
  }
  return true;
}
