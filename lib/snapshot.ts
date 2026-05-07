import 'server-only';
import { getHistorical, getQuote, getSummary } from './market';
import {
  annualizedVol,
  maxDrawdown,
  pctChange,
  rsi,
  sharpe,
  technicalScore,
} from './indicators';
import type { Candle, Quote } from './types';
import { sleep } from './utils';

export type Metrics = {
  // Valuation
  trailingPE: number | null;
  forwardPE: number | null;
  pegRatio: number | null;
  priceToBook: number | null;
  evToEbitda: number | null;
  earningsYield: number | null;        // 1/PE
  fcfYield: number | null;             // FCF / market cap
  // Growth
  revenueGrowth: number | null;
  earningsGrowth: number | null;
  // Quality / profitability
  roe: number | null;
  roa: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  profitMargin: number | null;
  // Balance sheet / safety
  debtToEquity: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  totalDebt: number | null;
  totalCash: number | null;
  freeCashflow: number | null;
  operatingCashflow: number | null;
  // Income
  dividendYield: number | null;
  payoutRatio: number | null;
  // Ownership / sentiment
  shortPercentOfFloat: number | null;
  heldByInsiders: number | null;
  heldByInstitutions: number | null;
  analystTargetMean: number | null;
  analystRecommendationMean: number | null;
  // Price action
  marketCap: number | null;
  beta: number | null;
  rsi14: number | null;
  techScore: number;
  momentum1m: number | null;
  momentum3m: number | null;
  momentum6m: number | null;
  momentum12m: number | null;
  momentum12_1: number | null;        // 12m minus most recent month (academic momentum factor)
  distFrom52wHigh: number | null;     // 0.05 = 5% off the high
  distFrom52wLow: number | null;
  annualizedVol: number | null;
  sharpe1y: number | null;
  maxDD1y: number | null;
  avgVolume: number | null;
  volumeSpike: number | null;          // recent vs avg
  // Composite quality (Piotroski-style 9-point check)
  qualityScore: number | null;
  // Bankruptcy-risk approximation (Altman Z-style); higher is safer.
  safetyScore: number | null;
  // Greenblatt magic-formula-style composite (earnings yield × ROE)
  magicFormulaScore: number | null;
};

export type Snapshot = {
  symbol: string;
  name?: string;
  sector?: string | null;
  industry?: string | null;
  quote: Quote;
  candles: Candle[];
  fundamentals: any;
  metrics: Metrics;
};

const snapshotCache = new Map<string, { value: Snapshot; expires: number }>();
const TTL_MS = 5 * 60_000;

export async function getSnapshot(symbol: string): Promise<Snapshot | null> {
  const sym = symbol.toUpperCase();
  const cached = snapshotCache.get(sym);
  if (cached && cached.expires > Date.now()) return cached.value;

  const [quote, candles, fundamentals] = await Promise.all([
    getQuote(sym),
    getHistorical(sym, '1y', '1d'),
    getSummary(sym),
  ]);
  if (!quote) return null;

  const metrics = computeMetrics(quote, candles, fundamentals);
  const snap: Snapshot = {
    symbol: sym,
    name: quote.longName ?? quote.shortName,
    sector: quote.sector ?? fundamentals?.assetProfile?.sector ?? null,
    industry: quote.industry ?? fundamentals?.assetProfile?.industry ?? null,
    quote,
    candles,
    fundamentals,
    metrics,
  };
  snapshotCache.set(sym, { value: snap, expires: Date.now() + TTL_MS });
  return snap;
}

/**
 * Fetch many snapshots with bounded concurrency. Used by the strategy runner.
 */
export async function getSnapshots(
  symbols: string[],
  opts: { concurrency?: number } = {},
): Promise<Snapshot[]> {
  const concurrency = opts.concurrency ?? 4;
  const out: Snapshot[] = [];
  let i = 0;
  async function worker() {
    while (i < symbols.length) {
      const idx = i++;
      const sym = symbols[idx];
      try {
        const s = await getSnapshot(sym);
        if (s) out.push(s);
      } catch (err) {
        console.error('[snapshot] failed', sym, err);
      }
      await sleep(40);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return out;
}

function num(v: any): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  if (typeof v === 'object' && 'raw' in v) return num((v as any).raw);
  const n = Number(v);
  return isFinite(n) ? n : null;
}

function computeMetrics(quote: Quote, candles: Candle[], fundamentals: any): Metrics {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);

  const fin = fundamentals?.financialData ?? {};
  const ks = fundamentals?.defaultKeyStatistics ?? {};
  const sd = fundamentals?.summaryDetail ?? {};

  // Price-derived metrics
  const last = closes.length ? closes[closes.length - 1] : null;
  const r = rsi(closes, 14);
  const lastRsi = r[r.length - 1];
  const ts = technicalScore(closes, highs, lows).score;
  const m1 = closes.length >= 22 ? pctChange(closes[closes.length - 22], last!) : null;
  const m3 = closes.length >= 64 ? pctChange(closes[closes.length - 64], last!) : null;
  const m6 = closes.length >= 127 ? pctChange(closes[closes.length - 127], last!) : null;
  const m12 = closes.length >= 252 ? pctChange(closes[closes.length - 252], last!) : null;
  const m12_1 =
    closes.length >= 252 && last != null
      ? pctChange(closes[closes.length - 252], closes[closes.length - 22])
      : null;

  let hi52: number | null = null;
  let lo52: number | null = null;
  if (closes.length) {
    const window = closes.slice(Math.max(0, closes.length - 252));
    hi52 = Math.max(...window);
    lo52 = Math.min(...window);
  }
  const distHi = hi52 && last != null ? (hi52 - last) / hi52 : null;
  const distLo = lo52 && last != null ? (last - lo52) / lo52 : null;

  const vol = closes.length >= 30 ? annualizedVol(closes) : null;
  const sh = closes.length >= 30 ? sharpe(closes) : null;
  const dd = closes.length >= 30 ? maxDrawdown(closes) : null;

  // Volume spike: avg volume of last 5 days / avg volume of last 60 days.
  let volumeSpike: number | null = null;
  if (candles.length >= 60) {
    const last5 = candles.slice(-5).reduce((a, b) => a + (b.volume || 0), 0) / 5;
    const last60 = candles.slice(-60).reduce((a, b) => a + (b.volume || 0), 0) / 60;
    if (last60 > 0) volumeSpike = last5 / last60;
  }

  // Fundamentals
  const trailingPE = num(quote.trailingPE) ?? num(sd.trailingPE);
  const forwardPE = num(quote.forwardPE) ?? num(sd.forwardPE);
  const pegRatio = num(ks.pegRatio);
  const priceToBook = num(ks.priceToBook);
  const evToEbitda = num(ks.enterpriseToEbitda);
  const earningsYield = trailingPE && trailingPE > 0 ? 1 / trailingPE : null;
  const marketCap = num(quote.marketCap);
  const fcf = num(fin.freeCashflow);
  const fcfYield = fcf && marketCap && marketCap > 0 ? fcf / marketCap : null;

  const roe = num(fin.returnOnEquity);
  const roa = num(fin.returnOnAssets);
  const grossMargin = num(fin.grossMargins);
  const operatingMargin = num(fin.operatingMargins);
  const profitMargin = num(ks.profitMargins) ?? num(fin.profitMargins);
  const debtToEquity = num(fin.debtToEquity);
  const currentRatio = num(fin.currentRatio);
  const quickRatio = num(fin.quickRatio);
  const totalDebt = num(fin.totalDebt);
  const totalCash = num(fin.totalCash);
  const operatingCashflow = num(fin.operatingCashflow);

  // Quality score (Piotroski-inspired, simplified to current snapshot data — 9 points)
  const qChecks = [
    roe != null && roe > 0,
    roe != null && roe > 0.15,
    operatingMargin != null && operatingMargin > 0,
    operatingMargin != null && operatingMargin > 0.10,
    fcf != null && fcf > 0,
    num(fin.earningsGrowth) != null && (num(fin.earningsGrowth) ?? 0) > 0,
    num(fin.revenueGrowth) != null && (num(fin.revenueGrowth) ?? 0) > 0,
    currentRatio != null && currentRatio > 1.5,
    debtToEquity != null && debtToEquity < 100, // Yahoo expresses as %; ~100% = 1.0x
  ];
  const qualityScore = qChecks.some((v) => v != null)
    ? qChecks.filter(Boolean).length
    : null;

  // Safety score (Altman-Z-inspired: working-cap, profitability, leverage, market value).
  // Components are normalized to 0–1 then summed weighted.
  let safety: number | null = null;
  {
    const parts: number[] = [];
    if (currentRatio != null) parts.push(Math.max(0, Math.min(1, (currentRatio - 1) / 2)));
    if (operatingMargin != null) parts.push(Math.max(0, Math.min(1, operatingMargin / 0.25)));
    if (totalDebt != null && marketCap != null && marketCap > 0)
      parts.push(Math.max(0, Math.min(1, 1 - totalDebt / (marketCap + totalDebt))));
    if (fcf != null && marketCap != null && marketCap > 0)
      parts.push(Math.max(0, Math.min(1, fcf / Math.max(marketCap * 0.05, 1))));
    if (parts.length >= 2) safety = (parts.reduce((a, b) => a + b, 0) / parts.length) * 100;
  }

  // Magic Formula composite: earnings yield × ROE rescaled.
  let mf: number | null = null;
  if (earningsYield != null && roe != null && earningsYield > 0 && roe > 0) {
    mf = Math.min(100, (earningsYield * 200 + roe * 100) / 1.5);
  }

  return {
    trailingPE,
    forwardPE,
    pegRatio,
    priceToBook,
    evToEbitda,
    earningsYield,
    fcfYield,
    revenueGrowth: num(fin.revenueGrowth),
    earningsGrowth: num(fin.earningsGrowth),
    roe,
    roa,
    grossMargin,
    operatingMargin,
    profitMargin,
    debtToEquity,
    currentRatio,
    quickRatio,
    totalDebt,
    totalCash,
    freeCashflow: fcf,
    operatingCashflow,
    dividendYield: num(quote.dividendYield) ?? num(sd.dividendYield),
    payoutRatio: num(sd.payoutRatio),
    shortPercentOfFloat: num(ks.shortPercentOfFloat),
    heldByInsiders: num(ks.heldPercentInsiders),
    heldByInstitutions: num(ks.heldPercentInstitutions),
    analystTargetMean: num(fin.targetMeanPrice),
    analystRecommendationMean: num(fin.recommendationMean),
    marketCap,
    beta: num(quote.beta) ?? num(ks.beta),
    rsi14: isFinite(lastRsi) ? lastRsi : null,
    techScore: ts,
    momentum1m: m1,
    momentum3m: m3,
    momentum6m: m6,
    momentum12m: m12,
    momentum12_1: m12_1,
    distFrom52wHigh: distHi,
    distFrom52wLow: distLo,
    annualizedVol: vol != null && isFinite(vol) ? vol : null,
    sharpe1y: sh != null && isFinite(sh) ? sh : null,
    maxDD1y: dd != null && isFinite(dd) ? dd : null,
    avgVolume: num(quote.avgVolume),
    volumeSpike,
    qualityScore,
    safetyScore: safety,
    magicFormulaScore: mf,
  };
}
