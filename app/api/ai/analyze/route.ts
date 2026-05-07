import { NextRequest } from 'next/server';
import { analyzeStock } from '@/lib/ai';
import { getHistorical, getNews, getQuote, getSummary } from '@/lib/market';
import { recordSignal } from '@/lib/repositories';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = String(body?.symbol ?? '').trim().toUpperCase();
    if (!symbol) return bad('symbol is required');

    const [quote, candles, fundamentals, news] = await Promise.all([
      getQuote(symbol),
      getHistorical(symbol, '1y', '1d'),
      getSummary(symbol),
      getNews(symbol, 8),
    ]);
    if (!quote) return bad(`Quote not found for ${symbol}`, 404);

    const sig = await analyzeStock({ symbol, quote, candles, fundamentals, news });
    const persisted = recordSignal(sig);
    return ok(persisted);
  } catch (err) {
    return serverError(err);
  }
}
