import { NextRequest } from 'next/server';
import { getHistorical, type Range } from '@/lib/market';
import { bollinger, ema, macd, rsi, sma, technicalScore } from '@/lib/indicators';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    if (!symbol) return bad('symbol is required');
    const range = (req.nextUrl.searchParams.get('range') ?? '1y') as Range;
    const candles = await getHistorical(symbol, range, '1d');
    if (!candles.length) return ok({ symbol, indicators: null });

    const closes = candles.map((c) => c.close);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);

    const ts = technicalScore(closes, highs, lows);
    const macdRes = macd(closes);
    const bb = bollinger(closes, 20, 2);
    return ok({
      symbol: symbol.toUpperCase(),
      range,
      score: ts.score,
      signals: ts.signals,
      series: {
        date: candles.map((c) => c.date),
        close: closes,
        sma20: sma(closes, 20),
        sma50: sma(closes, 50),
        sma200: sma(closes, 200),
        ema20: ema(closes, 20),
        rsi14: rsi(closes, 14),
        macd: macdRes.macd,
        macdSignal: macdRes.signal,
        macdHist: macdRes.hist,
        bbUpper: bb.upper,
        bbLower: bb.lower,
        bbMid: bb.mid,
      },
    });
  } catch (err) {
    return serverError(err);
  }
}
