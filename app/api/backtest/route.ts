import { NextRequest } from 'next/server';
import { backtest, type Strategy, type BacktestParams } from '@/lib/backtest';
import { getHistorical, type Range } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const STRATEGIES: Strategy[] = ['sma_crossover', 'rsi_mean_reversion', 'breakout_20', 'buy_and_hold'];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = String(body?.symbol ?? '').trim().toUpperCase();
    const strategy = body?.strategy as Strategy;
    const range = (body?.range as Range) ?? '5y';
    if (!symbol) return bad('symbol is required');
    if (!STRATEGIES.includes(strategy)) return bad('invalid strategy');

    const candles = await getHistorical(symbol, range, '1d');
    if (candles.length < 60) return bad('Not enough history for backtest', 422);

    const params: BacktestParams = {
      strategy,
      fast: numOrUndef(body?.fast),
      slow: numOrUndef(body?.slow),
      rsiPeriod: numOrUndef(body?.rsiPeriod),
      rsiBuy: numOrUndef(body?.rsiBuy),
      rsiSell: numOrUndef(body?.rsiSell),
      breakoutWindow: numOrUndef(body?.breakoutWindow),
    };
    const result = backtest(candles, params);
    return ok({ symbol, range, params, result });
  } catch (err) {
    return serverError(err);
  }
}

function numOrUndef(v: unknown): number | undefined {
  const n = Number(v);
  return isFinite(n) ? n : undefined;
}
