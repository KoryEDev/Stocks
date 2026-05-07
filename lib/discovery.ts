import 'server-only';
import { getHistorical, getQuotes, getNews, getSummary } from './market';
import { rsi, technicalScore, pctChange } from './indicators';
import { getUniverse } from './universe';
import {
  finishDiscoveryRun,
  recordSignal,
  recordTrackedMetric,
  startDiscoveryRun,
} from './repositories';
import { analyzeStock, rankCandidates, type DiscoveryCandidate } from './ai';
import { sleep } from './utils';

export type DiscoveryResult = {
  runId: number;
  scanned: number;
  surfaced: number;
  picks: { symbol: string; rationale: string; signalId: string }[];
};

let _running = false;

export function isDiscoveryRunning() {
  return _running;
}

/**
 * Scans the configured universe, computes per-symbol metrics, persists tracked snapshots,
 * asks the AI to rank top candidates, then generates full analyses for the picks.
 */
export async function runDiscovery(opts: { topN?: number } = {}): Promise<DiscoveryResult> {
  if (_running) throw new Error('Discovery already running');
  _running = true;
  const universe = getUniverse().filter((s) => !s.startsWith('^'));
  const runId = startDiscoveryRun(universe.length);
  const topN = opts.topN ?? 5;
  let surfaced = 0;
  let picks: DiscoveryResult['picks'] = [];

  try {
    const quoteList = await getQuotes(universe);
    const quoteBySym = new Map(quoteList.map((q) => [q.symbol, q]));

    const candidates: DiscoveryCandidate[] = [];

    for (const sym of universe) {
      try {
        const candles = await getHistorical(sym, '1y', '1d');
        if (candles.length < 60) continue;
        const closes = candles.map((c) => c.close);
        const highs = candles.map((c) => c.high);
        const lows = candles.map((c) => c.low);
        const last = closes[closes.length - 1];
        const r = rsi(closes, 14);
        const lastRsi = r[r.length - 1];
        const ts = technicalScore(closes, highs, lows).score;
        const ret1m = closes.length >= 22 ? pctChange(closes[closes.length - 22], last) : null;
        const ret3m = closes.length >= 64 ? pctChange(closes[closes.length - 64], last) : null;
        const q = quoteBySym.get(sym);
        const volRatio = q?.volume && q?.avgVolume ? q.volume / q.avgVolume : null;

        recordTrackedMetric({
          symbol: sym,
          price: last,
          changePct: q?.changePct ?? null,
          volume: q?.volume ?? null,
          rsi14: isFinite(lastRsi) ? lastRsi : null,
          techScore: ts,
          momentum1m: ret1m,
          momentum3m: ret3m,
        });

        candidates.push({
          symbol: sym,
          technicalScore: ts,
          momentum1m: ret1m,
          momentum3m: ret3m,
          rsi14: isFinite(lastRsi) ? lastRsi : null,
          price: last,
          changePct: q?.changePct ?? null,
          volumeRatio: volRatio,
          marketCap: q?.marketCap ?? null,
          sector: q?.sector ?? null,
        });

        // Polite throttle so we don't hammer Yahoo.
        await sleep(50);
      } catch (err) {
        console.error('[discovery] symbol failed', sym, err);
      }
    }

    // Pre-filter: drop overbought (RSI > 78) or in clear downtrend (tech < 40).
    const eligible = candidates.filter(
      (c) => (c.rsi14 ?? 0) <= 78 && c.technicalScore >= 50,
    );

    const topList = eligible.length > 0 ? eligible : candidates;
    const ranked = await rankCandidates(topList, topN);

    for (const r of ranked) {
      try {
        const q = quoteBySym.get(r.symbol);
        if (!q) continue;
        const candles = await getHistorical(r.symbol, '1y', '1d');
        const [fundamentals, news] = await Promise.all([
          getSummary(r.symbol),
          getNews(r.symbol, 6),
        ]);
        const sig = await analyzeStock({
          symbol: r.symbol,
          quote: q,
          candles,
          fundamentals,
          news,
        });
        const persisted = recordSignal(sig);
        picks.push({ symbol: r.symbol, rationale: r.rationale, signalId: persisted.id });
        surfaced++;
      } catch (err) {
        console.error('[discovery] analysis failed for', r.symbol, err);
      }
    }
  } finally {
    finishDiscoveryRun(runId, surfaced);
    _running = false;
  }

  return { runId, scanned: universe.length, surfaced, picks };
}
