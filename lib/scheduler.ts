import 'server-only';
import { runDiscovery } from './discovery';
import { runManager } from './ai-portfolio';

let _started = false;
const _intervals: NodeJS.Timeout[] = [];

/**
 * Background loops. Started lazily on first hit to /api/* in the server runtime.
 *   - Discovery scan (writes AI signals): every DISCOVERY_INTERVAL_MIN (default 15).
 *   - AI portfolio rebalance: every AI_PORTFOLIO_INTERVAL_MIN (default 60).
 */
export function ensureScheduler() {
  if (_started) return;
  _started = true;

  const discoveryMin = Number(process.env.DISCOVERY_INTERVAL_MIN || '15');
  const portfolioMin = Number(process.env.AI_PORTFOLIO_INTERVAL_MIN || '60');
  const dms = Math.max(2, discoveryMin) * 60_000;
  const pms = Math.max(5, portfolioMin) * 60_000;

  // Initial kicks, staggered.
  setTimeout(() => {
    runDiscovery({ topN: 5 }).catch((err) => console.error('[scheduler] initial discovery failed', err));
  }, 30_000);
  setTimeout(() => {
    runManager().catch((err) => console.error('[scheduler] initial portfolio rebalance failed', err));
  }, 90_000);

  const di = setInterval(() => {
    runDiscovery({ topN: 5 }).catch((err) => console.error('[scheduler] periodic discovery failed', err));
  }, dms);
  const pi = setInterval(() => {
    runManager().catch((err) => console.error('[scheduler] periodic portfolio rebalance failed', err));
  }, pms);
  _intervals.push(di, pi);

  for (const t of _intervals) if (typeof t.unref === 'function') t.unref();
}
