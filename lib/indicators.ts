// Pure technical-indicator math. All inputs are arrays of numbers (close prices unless noted).
// Outputs are arrays aligned to the input length, NaN where not-yet-available.

export function sma(values: number[], period: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  if (period <= 0 || values.length === 0) return out;
  const k = 2 / (period + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  // Mark warmup as NaN for cleanliness
  for (let i = 0; i < Math.min(period - 1, values.length); i++) out[i] = NaN;
  return out;
}

export function rsi(values: number[], period = 14): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  if (values.length < period + 1) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const ch = values[i] - values[i - 1];
    if (ch >= 0) gain += ch;
    else loss -= ch;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < values.length; i++) {
    const ch = values[i] - values[i - 1];
    const g = ch > 0 ? ch : 0;
    const l = ch < 0 ? -ch : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function macd(
  values: number[],
  fast = 12,
  slow = 26,
  signal = 9,
): { macd: number[]; signal: number[]; hist: number[] } {
  const fastE = ema(values, fast);
  const slowE = ema(values, slow);
  const m = values.map((_, i) =>
    isFinite(fastE[i]) && isFinite(slowE[i]) ? fastE[i] - slowE[i] : NaN,
  );
  // Signal = EMA of MACD where defined
  const validStart = m.findIndex((v) => isFinite(v));
  const sig = new Array<number>(values.length).fill(NaN);
  if (validStart >= 0) {
    const trimmed = m.slice(validStart).map((v) => (isFinite(v) ? v : 0));
    const sigPart = ema(trimmed, signal);
    for (let i = 0; i < sigPart.length; i++) sig[validStart + i] = sigPart[i];
  }
  const hist = m.map((v, i) => (isFinite(v) && isFinite(sig[i]) ? v - sig[i] : NaN));
  return { macd: m, signal: sig, hist };
}

export function bollinger(
  values: number[],
  period = 20,
  mult = 2,
): { mid: number[]; upper: number[]; lower: number[] } {
  const mid = sma(values, period);
  const upper = new Array<number>(values.length).fill(NaN);
  const lower = new Array<number>(values.length).fill(NaN);
  for (let i = period - 1; i < values.length; i++) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) sum += (values[j] - mid[i]) ** 2;
    const sd = Math.sqrt(sum / period);
    upper[i] = mid[i] + mult * sd;
    lower[i] = mid[i] - mult * sd;
  }
  return { mid, upper, lower };
}

export function atr(
  high: number[],
  low: number[],
  close: number[],
  period = 14,
): number[] {
  const n = close.length;
  const out = new Array<number>(n).fill(NaN);
  if (n < 2) return out;
  const tr: number[] = new Array(n).fill(0);
  tr[0] = high[0] - low[0];
  for (let i = 1; i < n; i++) {
    tr[i] = Math.max(
      high[i] - low[i],
      Math.abs(high[i] - close[i - 1]),
      Math.abs(low[i] - close[i - 1]),
    );
  }
  let sum = 0;
  for (let i = 0; i < period; i++) sum += tr[i];
  out[period - 1] = sum / period;
  for (let i = period; i < n; i++) out[i] = (out[i - 1] * (period - 1) + tr[i]) / period;
  return out;
}

export function stddev(values: number[], period: number): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  const m = sma(values, period);
  for (let i = period - 1; i < values.length; i++) {
    let s = 0;
    for (let j = i - period + 1; j <= i; j++) s += (values[j] - m[i]) ** 2;
    out[i] = Math.sqrt(s / period);
  }
  return out;
}

export function returns(values: number[]): number[] {
  const out = new Array<number>(values.length).fill(NaN);
  for (let i = 1; i < values.length; i++) {
    if (values[i - 1] !== 0) out[i] = (values[i] - values[i - 1]) / values[i - 1];
  }
  return out;
}

export function annualizedVol(values: number[], periodsPerYear = 252): number {
  const r = returns(values).filter((x) => isFinite(x));
  if (r.length < 2) return NaN;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const variance = r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1);
  return Math.sqrt(variance) * Math.sqrt(periodsPerYear);
}

export function sharpe(values: number[], rfAnnual = 0.045, periodsPerYear = 252): number {
  const r = returns(values).filter((x) => isFinite(x));
  if (r.length < 2) return NaN;
  const mean = r.reduce((a, b) => a + b, 0) / r.length;
  const variance = r.reduce((a, b) => a + (b - mean) ** 2, 0) / (r.length - 1);
  const sd = Math.sqrt(variance);
  if (sd === 0) return 0;
  const annMean = mean * periodsPerYear;
  const annSd = sd * Math.sqrt(periodsPerYear);
  return (annMean - rfAnnual) / annSd;
}

export function maxDrawdown(values: number[]): number {
  let peak = values[0] ?? 0;
  let maxDd = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    const dd = peak === 0 ? 0 : (v - peak) / peak;
    if (dd < maxDd) maxDd = dd;
  }
  return maxDd; // negative number
}

export function pctChange(a: number | null | undefined, b: number | null | undefined): number {
  if (a == null || b == null || !isFinite(a) || !isFinite(b) || a === 0) return NaN;
  return (b - a) / a;
}

export function lastN<T>(arr: T[], n: number): T[] {
  return arr.slice(Math.max(0, arr.length - n));
}

// Compose a "technical score" from 0-100 — used as a quick screening signal.
export function technicalScore(close: number[], high: number[], low: number[]): {
  score: number;
  signals: { label: string; bullish: boolean; weight: number }[];
} {
  const signals: { label: string; bullish: boolean; weight: number }[] = [];
  if (close.length < 60) return { score: 50, signals };
  const last = close[close.length - 1];
  const sma20 = sma(close, 20);
  const sma50 = sma(close, 50);
  const sma200 = sma(close, 200);
  const r = rsi(close, 14);
  const m = macd(close);

  const lastSma20 = sma20[sma20.length - 1];
  const lastSma50 = sma50[sma50.length - 1];
  const lastSma200 = sma200[sma200.length - 1];
  const lastRsi = r[r.length - 1];
  const lastMacd = m.macd[m.macd.length - 1];
  const lastSig = m.signal[m.signal.length - 1];

  let pts = 0;
  let total = 0;

  if (isFinite(lastSma20)) {
    const bull = last > lastSma20;
    signals.push({ label: 'Price > 20D SMA', bullish: bull, weight: 1 });
    pts += bull ? 1 : 0;
    total += 1;
  }
  if (isFinite(lastSma50)) {
    const bull = last > lastSma50;
    signals.push({ label: 'Price > 50D SMA', bullish: bull, weight: 1.5 });
    pts += bull ? 1.5 : 0;
    total += 1.5;
  }
  if (isFinite(lastSma200)) {
    const bull = last > lastSma200;
    signals.push({ label: 'Price > 200D SMA', bullish: bull, weight: 2 });
    pts += bull ? 2 : 0;
    total += 2;
  }
  if (isFinite(lastSma50) && isFinite(lastSma200)) {
    const bull = lastSma50 > lastSma200;
    signals.push({ label: 'Golden cross alignment (50>200)', bullish: bull, weight: 1.5 });
    pts += bull ? 1.5 : 0;
    total += 1.5;
  }
  if (isFinite(lastRsi)) {
    const bull = lastRsi >= 50 && lastRsi <= 70;
    signals.push({
      label: `RSI ${lastRsi.toFixed(1)} ${bull ? 'in bullish range' : 'outside 50-70'}`,
      bullish: bull,
      weight: 1.5,
    });
    pts += bull ? 1.5 : 0;
    total += 1.5;
  }
  if (isFinite(lastMacd) && isFinite(lastSig)) {
    const bull = lastMacd > lastSig;
    signals.push({ label: 'MACD > Signal', bullish: bull, weight: 1.5 });
    pts += bull ? 1.5 : 0;
    total += 1.5;
  }

  // 1-month momentum
  if (close.length >= 21) {
    const ret = pctChange(close[close.length - 22], last);
    const bull = ret > 0;
    signals.push({
      label: `1M momentum ${(ret * 100).toFixed(1)}%`,
      bullish: bull,
      weight: 1,
    });
    pts += bull ? 1 : 0;
    total += 1;
  }
  // 3-month momentum
  if (close.length >= 63) {
    const ret = pctChange(close[close.length - 64], last);
    const bull = ret > 0;
    signals.push({
      label: `3M momentum ${(ret * 100).toFixed(1)}%`,
      bullish: bull,
      weight: 1,
    });
    pts += bull ? 1 : 0;
    total += 1;
  }

  // Distance from 52w high
  if (close.length >= 252) {
    const lookback = close.slice(close.length - 252);
    const hi = Math.max(...lookback);
    const distance = (hi - last) / hi;
    const bull = distance < 0.1; // within 10% of 52w high
    signals.push({
      label: `Within 10% of 52w high (${(distance * 100).toFixed(1)}% off)`,
      bullish: bull,
      weight: 1,
    });
    pts += bull ? 1 : 0;
    total += 1;
  }

  const score = total === 0 ? 50 : Math.round((pts / total) * 100);
  return { score, signals };
}
