import { NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { runScreener, type ScreenerFilters } from '@/lib/screener';
import { listStrategies } from '@/lib/strategies';
import { runStrategy } from '@/lib/strategy-runner';
import { ALL_POOL_IDS, type PoolId } from '@/lib/scanner';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 300;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-4-7';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query = String(body?.query ?? '').trim();
    if (!query) return bad('query is required');

    if (!process.env.ANTHROPIC_API_KEY) {
      // Heuristic fallback: keyword routing to a strategy.
      const guessed = keywordRouteToStrategy(query);
      if (guessed) {
        const result = await runStrategy(guessed, { max: 25 });
        return ok({ mode: 'strategy', strategyId: guessed, result, query, fallback: true });
      }
      const filters = keywordToFilters(query);
      const rows = await runScreener(filters);
      return ok({ mode: 'filters', filters, result: rows.slice(0, 30), query, fallback: true });
    }

    const strategies = listStrategies();
    const sys = `You translate a casual investing request into machine instructions for a screener.
You have two output modes:

1) "strategy": pick exactly one of the predefined hedge-fund strategies that best fits.
2) "filters": emit a JSON filter object understood by the standard screener.

Respond ONLY with JSON in this shape:
{ "mode": "strategy", "strategyId": "<id>", "pool": "<poolId or null>", "explanation": "<one short sentence in plain English>" }
OR
{ "mode": "filters", "filters": { ... ScreenerFilters fields ... }, "explanation": "<one short sentence>" }

Rules:
- Prefer "strategy" when the user describes a recognizable factor (value, momentum, dividend, oversold, breakout, quality, growth-at-reasonable-price, magic formula, low vol, short squeeze, small-cap value).
- Use "filters" if they describe specific numeric constraints (P/E < X, market cap > Y, etc).

Available strategy IDs (and what they do):
${strategies.map((s) => `- ${s.id}: ${s.tagline}`).join('\n')}

Available pools:
${ALL_POOL_IDS.join(', ')}

ScreenerFilters fields:
minPrice, maxPrice, minMarketCap, maxMarketCap, minPE, maxPE,
minBeta, maxBeta, minDividendYield, minRsi, maxRsi,
minTechScore, min1mReturn, max1mReturn, sectors[]`;

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 600,
      system: sys,
      messages: [{ role: 'user', content: query }],
    });
    const text = res.content
      .filter((b) => b.type === 'text')
      .map((b) => (b as any).text as string)
      .join('\n');

    const parsed = parseJson(text);

    if (parsed?.mode === 'strategy' && parsed.strategyId) {
      const pool = ALL_POOL_IDS.includes(parsed.pool) ? (parsed.pool as PoolId) : undefined;
      const result = await runStrategy(parsed.strategyId, { pool, max: 25 });
      return ok({ mode: 'strategy', strategyId: parsed.strategyId, pool, explanation: parsed.explanation, result, query });
    }
    if (parsed?.mode === 'filters' && parsed.filters && typeof parsed.filters === 'object') {
      const filters = sanitizeFilters(parsed.filters);
      const rows = await runScreener(filters);
      return ok({ mode: 'filters', filters, explanation: parsed.explanation, result: rows.slice(0, 30), query });
    }
    return bad('Could not interpret query', 422);
  } catch (err) {
    return serverError(err);
  }
}

function parseJson(text: string): any {
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]+?)```/);
  const body = fence ? fence[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

function sanitizeFilters(f: any): ScreenerFilters {
  const out: ScreenerFilters = {};
  const numKeys = [
    'minPrice', 'maxPrice', 'minMarketCap', 'maxMarketCap', 'minPE', 'maxPE',
    'minBeta', 'maxBeta', 'minDividendYield', 'minRsi', 'maxRsi',
    'minTechScore', 'min1mReturn', 'max1mReturn',
  ] as const;
  for (const k of numKeys) {
    const v = Number(f?.[k]);
    if (isFinite(v)) (out as any)[k] = v;
  }
  if (Array.isArray(f?.sectors)) out.sectors = f.sectors.map((x: any) => String(x)).filter(Boolean);
  return out;
}

// Heuristic fallbacks when no AI key is present.

function keywordRouteToStrategy(q: string): string | null {
  const s = q.toLowerCase();
  if (/(magic formula|cheap.*profit|profit.*cheap|greenblatt)/.test(s)) return 'cheap_and_profitable';
  if (/(garp|growth.*reasonable|peg)/.test(s)) return 'quality_at_fair_price';
  if (/(quality|compounder|wide moat)/.test(s)) return 'quality_compounders';
  if (/(momentum|winner|trend|riding|leader)/.test(s)) return 'strong_momentum';
  if (/(oversold|bounce|mean revert|dip)/.test(s)) return 'oversold_bounce';
  if (/(low vol|defensive|steady|conservative)/.test(s)) return 'low_volatility';
  if (/(dividend|yield|income|aristocrat)/.test(s)) return 'safe_dividend';
  if (/(breakout|52.?week.*high|new high)/.test(s)) return 'breakout_strength';
  if (/(short squeeze|heavily shorted)/.test(s)) return 'short_squeeze';
  if (/(safe.*value|altman|graham|safe value)/.test(s)) return 'safe_value';
  if (/(acquir|takeover|ev.*ebitda|cheap by takeover)/.test(s)) return 'cheap_takeover_target';
  if (/(cash flow|fcf|cash machine)/.test(s)) return 'cashflow_machines';
  if (/(high beta|aggressive|big mover)/.test(s)) return 'high_beta_growth';
  if (/(small.*cap|small cap.*value|fama)/.test(s)) return 'small_cap_value';
  return null;
}

function keywordToFilters(q: string): ScreenerFilters {
  const s = q.toLowerCase();
  const f: ScreenerFilters = {};
  if (/cheap|value|low p\.?e/.test(s)) { f.minPE = 0; f.maxPE = 18; }
  if (/dividend|yield/.test(s)) f.minDividendYield = 0.025;
  if (/large/.test(s)) f.minMarketCap = 5e10;
  if (/small/.test(s)) { f.minMarketCap = 3e8; f.maxMarketCap = 5e9; }
  if (/oversold/.test(s)) f.maxRsi = 35;
  if (/overbought|hot|momentum/.test(s)) { f.minRsi = 55; f.minTechScore = 60; }
  return f;
}
