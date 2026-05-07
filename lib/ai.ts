import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { AISignal, Quote } from './types';
import { technicalScore, rsi, macd, sma, pctChange } from './indicators';
import type { Candle } from './types';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-4-7';

let _client: Anthropic | null = null;
export function aiAvailable(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

function client(): Anthropic {
  if (!aiAvailable()) {
    throw new Error('ANTHROPIC_API_KEY not configured');
  }
  if (!_client) _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
  return _client;
}

export type AnalysisInput = {
  symbol: string;
  quote: Quote;
  candles: Candle[];
  fundamentals?: any;
  news?: { title: string; publisher?: string; published?: string }[];
};

const ANALYST_SYSTEM = `You are a senior quantitative equity analyst at a multi-strategy hedge fund.
You produce concise, actionable analyses for portfolio managers — emphasizing edge, asymmetry, and risk.
You are skeptical, evidence-based, and avoid empty hedging. You weight technicals, fundamentals,
catalysts, and sentiment together, and clearly state when conviction is low.

Important rules:
- Output STRICT JSON matching the schema given by the user. No prose outside JSON.
- score is 0-100 (overall opportunity quality, not just direction).
- rating ∈ {"STRONG_BUY","BUY","HOLD","AVOID"}.
- thesis is 2-4 sentences, specific to the data provided.
- bullCase / bearCase / catalysts / riskFactors: 2-5 short bullets each.
- priceTarget: a 6-12 month target if you can justify one, else null.
- horizon: e.g. "3-6 months", "12 months", or null.
- confidence: 0-1.
- All numbers must be JSON numbers, not strings.
- Never invent fundamentals you weren't given. If data is sparse, say so in thesis and lower confidence.
- This is research output for paper trading and education — not investment advice.`;

function buildContext(input: AnalysisInput) {
  const closes = input.candles.map((c) => c.close);
  const highs = input.candles.map((c) => c.high);
  const lows = input.candles.map((c) => c.low);

  const ts = technicalScore(closes, highs, lows);
  const lastClose = closes[closes.length - 1];
  const r = rsi(closes, 14);
  const m = macd(closes);
  const s50 = sma(closes, 50);
  const s200 = sma(closes, 200);
  const lastRsi = r[r.length - 1];
  const lastMacd = m.macd[m.macd.length - 1];
  const lastSig = m.signal[m.signal.length - 1];
  const lastSma50 = s50[s50.length - 1];
  const lastSma200 = s200[s200.length - 1];

  const ret1m = closes.length >= 22 ? pctChange(closes[closes.length - 22], lastClose) : null;
  const ret3m = closes.length >= 64 ? pctChange(closes[closes.length - 64], lastClose) : null;
  const ret6m = closes.length >= 127 ? pctChange(closes[closes.length - 127], lastClose) : null;
  const ret12m = closes.length >= 252 ? pctChange(closes[closes.length - 252], lastClose) : null;

  const window = closes.slice(Math.max(0, closes.length - 252));
  const hi52 = window.length ? Math.max(...window) : null;
  const lo52 = window.length ? Math.min(...window) : null;

  const fund = input.fundamentals?.summaryDetail || {};
  const ks = input.fundamentals?.defaultKeyStatistics || {};
  const fin = input.fundamentals?.financialData || {};
  const profile = input.fundamentals?.assetProfile || {};
  const earningsTrend = input.fundamentals?.earningsTrend?.trend || [];
  const recommendationTrend = input.fundamentals?.recommendationTrend?.trend || [];

  return {
    symbol: input.symbol,
    name: input.quote.longName || input.quote.shortName,
    sector: profile.sector ?? input.quote.sector,
    industry: profile.industry ?? input.quote.industry,
    summary: profile.longBusinessSummary?.slice(0, 800),
    employees: profile.fullTimeEmployees,
    quote: {
      price: input.quote.price,
      changePct: input.quote.changePct,
      marketCap: input.quote.marketCap,
      trailingPE: input.quote.trailingPE,
      forwardPE: input.quote.forwardPE,
      eps: input.quote.trailingEps,
      dividendYield: input.quote.dividendYield,
      beta: input.quote.beta,
      avgVolume: input.quote.avgVolume,
      week52High: input.quote.fiftyTwoWeekHigh,
      week52Low: input.quote.fiftyTwoWeekLow,
    },
    technicals: {
      rsi14: lastRsi,
      macd: lastMacd,
      macdSignal: lastSig,
      sma50: lastSma50,
      sma200: lastSma200,
      priceVsSma50Pct: lastSma50 ? (lastClose - lastSma50) / lastSma50 : null,
      priceVsSma200Pct: lastSma200 ? (lastClose - lastSma200) / lastSma200 : null,
      ret1m,
      ret3m,
      ret6m,
      ret12m,
      week52High: hi52,
      week52Low: lo52,
      score: ts.score,
      signals: ts.signals,
    },
    fundamentals: {
      profitMargin: ks.profitMargins,
      operatingMargin: fin.operatingMargins,
      returnOnEquity: fin.returnOnEquity,
      revenueGrowth: fin.revenueGrowth,
      earningsGrowth: fin.earningsGrowth,
      grossMargin: fin.grossMargins,
      debtToEquity: fin.debtToEquity,
      currentRatio: fin.currentRatio,
      freeCashflow: fin.freeCashflow,
      operatingCashflow: fin.operatingCashflow,
      pegRatio: ks.pegRatio,
      priceToBook: ks.priceToBook,
      enterpriseToEbitda: ks.enterpriseToEbitda,
      shortPercentOfFloat: ks.shortPercentOfFloat,
      heldByInsiders: ks.heldPercentInsiders,
      heldByInstitutions: ks.heldPercentInstitutions,
      analystTargetMean: fin.targetMeanPrice,
      analystRecommendationMean: fin.recommendationMean,
      analystRecommendationKey: fin.recommendationKey,
    },
    earningsTrend: earningsTrend.slice(0, 4).map((t: any) => ({
      period: t.period,
      growth: t.growth?.raw,
      epsEst: t.earningsEstimate?.avg?.raw,
      revEst: t.revenueEstimate?.avg?.raw,
    })),
    analystTrend: recommendationTrend.slice(0, 3).map((t: any) => ({
      period: t.period,
      strongBuy: t.strongBuy,
      buy: t.buy,
      hold: t.hold,
      sell: t.sell,
      strongSell: t.strongSell,
    })),
    news: (input.news ?? []).slice(0, 8).map((n) => ({
      title: n.title,
      publisher: n.publisher,
      published: n.published,
    })),
  };
}

const SCHEMA_BLOCK = `Return ONLY this JSON:
{
  "score": number,
  "rating": "STRONG_BUY"|"BUY"|"HOLD"|"AVOID",
  "thesis": string,
  "bullCase": string[],
  "bearCase": string[],
  "catalysts": string[],
  "riskFactors": string[],
  "priceTarget": number | null,
  "horizon": string | null,
  "confidence": number,
  "fundamentalsBrief": string
}`;

export async function analyzeStock(input: AnalysisInput): Promise<AISignal> {
  const ctx = buildContext(input);
  const techScore = ctx.technicals.score;

  if (!aiAvailable()) {
    return heuristicSignal(input, ctx);
  }

  const userMsg = `Analyze ${ctx.symbol} (${ctx.name ?? ''}).

Context:
${JSON.stringify(ctx, null, 2)}

${SCHEMA_BLOCK}`;

  try {
    const res = await client().messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: ANALYST_SYSTEM,
      messages: [{ role: 'user', content: userMsg }],
    });
    const text = res.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as any).text as string)
      .join('\n')
      .trim();
    const parsed = parseJsonFromText(text);
    return {
      id: '',
      symbol: input.symbol.toUpperCase(),
      createdAt: new Date().toISOString(),
      score: clampInt(parsed.score, 0, 100),
      rating: normalizeRating(parsed.rating),
      thesis: String(parsed.thesis ?? '').slice(0, 1200),
      bullCase: arr(parsed.bullCase),
      bearCase: arr(parsed.bearCase),
      catalysts: arr(parsed.catalysts),
      riskFactors: arr(parsed.riskFactors),
      priceTarget: numOrNull(parsed.priceTarget),
      horizon: parsed.horizon ? String(parsed.horizon) : null,
      confidence: numOrNull(parsed.confidence),
      technicalScore: techScore,
      fundamentalsBrief: parsed.fundamentalsBrief ? String(parsed.fundamentalsBrief).slice(0, 600) : undefined,
    };
  } catch (err) {
    console.error('[ai] analyzeStock failed, falling back to heuristic', err);
    return heuristicSignal(input, ctx);
  }
}

// ----- Helpers -----

function arr(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x)).filter(Boolean).slice(0, 6);
}

function clampInt(v: unknown, min: number, max: number) {
  const n = Number(v);
  if (!isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function numOrNull(v: unknown): number | null {
  const n = Number(v);
  return isFinite(n) ? n : null;
}

function normalizeRating(v: unknown): AISignal['rating'] {
  const s = String(v ?? '').toUpperCase();
  if (s === 'STRONG_BUY' || s === 'BUY' || s === 'HOLD' || s === 'AVOID') return s;
  return 'HOLD';
}

function parseJsonFromText(text: string): any {
  if (!text) return {};
  // Strip code fences if present.
  const fence = text.match(/```(?:json)?\s*([\s\S]+?)```/);
  const body = fence ? fence[1] : text;
  // Fall back to first {...} block.
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end === -1) return {};
  const slice = body.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    return {};
  }
}

// Heuristic fallback when no API key — keeps the product useful out-of-the-box.
function heuristicSignal(input: AnalysisInput, ctx: ReturnType<typeof buildContext>): AISignal {
  const ts = ctx.technicals.score;
  let rating: AISignal['rating'] = 'HOLD';
  if (ts >= 80) rating = 'STRONG_BUY';
  else if (ts >= 65) rating = 'BUY';
  else if (ts < 40) rating = 'AVOID';

  const bull: string[] = [];
  const bear: string[] = [];
  for (const s of ctx.technicals.signals.slice(0, 8)) {
    if (s.bullish) bull.push(s.label);
    else bear.push(s.label);
  }
  const target =
    ctx.quote.price && isFinite(ctx.quote.price)
      ? +(ctx.quote.price * (ts >= 65 ? 1.18 : ts <= 40 ? 0.9 : 1.05)).toFixed(2)
      : null;

  return {
    id: '',
    symbol: input.symbol.toUpperCase(),
    createdAt: new Date().toISOString(),
    score: ts,
    rating,
    thesis: `Heuristic read on ${ctx.symbol}: technical score ${ts}/100 with ${bull.length} bullish vs ${bear.length} bearish signals over the last year. AI key not configured — enable ANTHROPIC_API_KEY for narrative analysis.`,
    bullCase: bull.length ? bull : ['No clear bullish technical signals'],
    bearCase: bear.length ? bear : ['No clear bearish technical signals'],
    catalysts: ['Upcoming earnings', 'Macro-rate path', 'Sector rotation'],
    riskFactors: ['Macro shock', 'Earnings miss', 'Multiple compression'],
    priceTarget: target,
    horizon: '3-6 months',
    confidence: 0.4,
    technicalScore: ts,
    fundamentalsBrief: undefined,
  };
}

// ---------- Discovery: rank a batch and return top picks ----------

export type DiscoveryCandidate = {
  symbol: string;
  technicalScore: number;
  momentum1m: number | null;
  momentum3m: number | null;
  rsi14: number | null;
  price: number | null;
  changePct: number | null;
  volumeRatio: number | null; // today's volume vs avg
  marketCap: number | null;
  sector?: string | null;
};

export type DiscoveryRanking = {
  symbol: string;
  rationale: string;
};

export async function rankCandidates(
  candidates: DiscoveryCandidate[],
  topN = 5,
): Promise<DiscoveryRanking[]> {
  if (!aiAvailable()) {
    // Heuristic ranking by tech score + momentum.
    return [...candidates]
      .sort((a, b) => {
        const sa = a.technicalScore + 100 * (a.momentum1m ?? 0);
        const sb = b.technicalScore + 100 * (b.momentum1m ?? 0);
        return sb - sa;
      })
      .slice(0, topN)
      .map((c) => ({
        symbol: c.symbol,
        rationale: `Tech ${c.technicalScore}/100, 1M ${(c.momentum1m ?? 0) * 100 >= 0 ? '+' : ''}${((c.momentum1m ?? 0) * 100).toFixed(1)}%, RSI ${c.rsi14?.toFixed(1) ?? '—'}`,
      }));
  }

  const userMsg = `You are screening candidates for new long-side ideas at a multi-strategy fund.
Pick the top ${topN} most attractive based on the data below.
Reward: positive trend alignment, healthy momentum without extreme overbought, volume confirmation, reasonable cap.
Penalize: extended RSI > 80, weak momentum, falling below long-term MA, micro caps unless extreme strength.

Candidates:
${JSON.stringify(candidates, null, 2)}

Return ONLY this JSON: {"picks":[{"symbol":string,"rationale":string}]}`;

  try {
    const res = await client().messages.create({
      model: MODEL,
      max_tokens: 1200,
      system: ANALYST_SYSTEM,
      messages: [{ role: 'user', content: userMsg }],
    });
    const text = res.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as any).text as string)
      .join('\n');
    const parsed = parseJsonFromText(text);
    const picks = Array.isArray(parsed.picks) ? parsed.picks : [];
    return picks
      .filter((p: any) => p?.symbol)
      .slice(0, topN)
      .map((p: any) => ({ symbol: String(p.symbol).toUpperCase(), rationale: String(p.rationale ?? '') }));
  } catch (err) {
    console.error('[ai] rankCandidates failed, falling back to heuristic', err);
    return [...candidates]
      .sort((a, b) => {
        const sa = a.technicalScore + 100 * (a.momentum1m ?? 0);
        const sb = b.technicalScore + 100 * (b.momentum1m ?? 0);
        return sb - sa;
      })
      .slice(0, topN)
      .map((c) => ({
        symbol: c.symbol,
        rationale: `Tech ${c.technicalScore}/100, 1M ${(c.momentum1m ?? 0) * 100 >= 0 ? '+' : ''}${((c.momentum1m ?? 0) * 100).toFixed(1)}%, RSI ${c.rsi14?.toFixed(1) ?? '—'}`,
      }));
  }
}
