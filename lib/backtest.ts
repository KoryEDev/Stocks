import { sma, rsi as rsiCalc } from './indicators';
import type { Candle } from './types';

export type Strategy =
  | 'sma_crossover'
  | 'rsi_mean_reversion'
  | 'breakout_20'
  | 'buy_and_hold';

export type BacktestParams = {
  strategy: Strategy;
  fast?: number;
  slow?: number;
  rsiPeriod?: number;
  rsiBuy?: number; // e.g. 30
  rsiSell?: number; // e.g. 70
  breakoutWindow?: number;
};

export type BacktestResult = {
  strategy: Strategy;
  trades: {
    entryDate: string;
    entryPrice: number;
    exitDate: string;
    exitPrice: number;
    returnPct: number;
  }[];
  equity: { date: string; value: number }[];
  totalReturnPct: number;
  buyHoldReturnPct: number;
  winRate: number;
  avgTradePct: number;
  maxDrawdownPct: number;
  sharpe: number;
};

const PERIODS_PER_YEAR = 252;

export function backtest(candles: Candle[], params: BacktestParams): BacktestResult {
  if (candles.length < 60) {
    return emptyResult(params.strategy);
  }
  const closes = candles.map((c) => c.close);
  const dates = candles.map((c) => c.date);

  let signals: number[] = [];
  switch (params.strategy) {
    case 'sma_crossover': {
      const f = params.fast ?? 20;
      const s = params.slow ?? 50;
      const fast = sma(closes, f);
      const slow = sma(closes, s);
      signals = closes.map((_, i) =>
        isFinite(fast[i]) && isFinite(slow[i]) ? (fast[i] > slow[i] ? 1 : 0) : 0,
      );
      break;
    }
    case 'rsi_mean_reversion': {
      const period = params.rsiPeriod ?? 14;
      const buy = params.rsiBuy ?? 30;
      const sell = params.rsiSell ?? 70;
      const r = rsiCalc(closes, period);
      let position = 0;
      signals = closes.map((_, i) => {
        const v = r[i];
        if (!isFinite(v)) return position;
        if (position === 0 && v < buy) position = 1;
        else if (position === 1 && v > sell) position = 0;
        return position;
      });
      break;
    }
    case 'breakout_20': {
      const w = params.breakoutWindow ?? 20;
      let position = 0;
      signals = closes.map((c, i) => {
        if (i < w) return 0;
        const window = closes.slice(i - w, i);
        const hi = Math.max(...window);
        const lo = Math.min(...window);
        if (position === 0 && c > hi) position = 1;
        else if (position === 1 && c < lo) position = 0;
        return position;
      });
      break;
    }
    case 'buy_and_hold':
    default:
      signals = closes.map(() => 1);
      break;
  }

  // Simulate: held position earns daily return; transitions occur at next bar's open.
  const trades: BacktestResult['trades'] = [];
  let equity = 1;
  const equitySeries: BacktestResult['equity'] = [{ date: dates[0], value: equity }];
  let entryIdx: number | null = null;

  for (let i = 1; i < closes.length; i++) {
    const heldYesterday = signals[i - 1] === 1;
    const dailyRet = heldYesterday ? (closes[i] - closes[i - 1]) / closes[i - 1] : 0;
    equity *= 1 + dailyRet;
    equitySeries.push({ date: dates[i], value: equity });

    const wasIn = signals[i - 1] === 1;
    const nowIn = signals[i] === 1;
    if (!wasIn && nowIn) entryIdx = i;
    if (wasIn && !nowIn && entryIdx != null) {
      const ep = closes[entryIdx];
      const xp = closes[i];
      trades.push({
        entryDate: dates[entryIdx],
        entryPrice: ep,
        exitDate: dates[i],
        exitPrice: xp,
        returnPct: (xp - ep) / ep,
      });
      entryIdx = null;
    }
  }
  // Close any open trade at the end.
  if (entryIdx != null) {
    const ep = closes[entryIdx];
    const xp = closes[closes.length - 1];
    trades.push({
      entryDate: dates[entryIdx],
      entryPrice: ep,
      exitDate: dates[dates.length - 1],
      exitPrice: xp,
      returnPct: (xp - ep) / ep,
    });
  }

  const totalReturnPct = equity - 1;
  const bh = closes[closes.length - 1] / closes[0] - 1;
  const wins = trades.filter((t) => t.returnPct > 0).length;
  const winRate = trades.length ? wins / trades.length : 0;
  const avgTradePct = trades.length ? trades.reduce((a, b) => a + b.returnPct, 0) / trades.length : 0;

  // Max drawdown of equity curve.
  let peak = equitySeries[0].value;
  let mdd = 0;
  for (const e of equitySeries) {
    if (e.value > peak) peak = e.value;
    const dd = (e.value - peak) / peak;
    if (dd < mdd) mdd = dd;
  }

  // Sharpe from daily strategy returns.
  const dailyRets: number[] = [];
  for (let i = 1; i < equitySeries.length; i++) {
    const a = equitySeries[i - 1].value;
    const b = equitySeries[i].value;
    if (a > 0) dailyRets.push((b - a) / a);
  }
  let sharpe = 0;
  if (dailyRets.length > 1) {
    const mean = dailyRets.reduce((a, b) => a + b, 0) / dailyRets.length;
    const variance =
      dailyRets.reduce((a, b) => a + (b - mean) ** 2, 0) / (dailyRets.length - 1);
    const sd = Math.sqrt(variance);
    sharpe = sd === 0 ? 0 : ((mean - 0.045 / PERIODS_PER_YEAR) / sd) * Math.sqrt(PERIODS_PER_YEAR);
  }

  return {
    strategy: params.strategy,
    trades,
    equity: equitySeries,
    totalReturnPct,
    buyHoldReturnPct: bh,
    winRate,
    avgTradePct,
    maxDrawdownPct: mdd,
    sharpe,
  };
}

function emptyResult(strategy: Strategy): BacktestResult {
  return {
    strategy,
    trades: [],
    equity: [],
    totalReturnPct: 0,
    buyHoldReturnPct: 0,
    winRate: 0,
    avgTradePct: 0,
    maxDrawdownPct: 0,
    sharpe: 0,
  };
}
