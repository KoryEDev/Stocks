import { NextRequest } from 'next/server';
import { getHistorical, type Interval, type Range } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const VALID_RANGES: Range[] = ['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max'];
const VALID_INTERVALS: Interval[] = ['1m', '2m', '5m', '15m', '30m', '60m', '1d', '1wk', '1mo'];

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    if (!symbol) return bad('symbol is required');
    const rangeRaw = (req.nextUrl.searchParams.get('range') ?? '1y') as Range;
    const intervalRaw = (req.nextUrl.searchParams.get('interval') ?? '1d') as Interval;
    const range = VALID_RANGES.includes(rangeRaw) ? rangeRaw : '1y';
    const interval = VALID_INTERVALS.includes(intervalRaw) ? intervalRaw : '1d';
    const candles = await getHistorical(symbol, range, interval);
    return ok({ symbol: symbol.toUpperCase(), range, interval, candles });
  } catch (err) {
    return serverError(err);
  }
}
