import 'server-only';
import { runDiscovery } from './discovery';

let _started = false;
let _interval: NodeJS.Timeout | null = null;

/**
 * Background discovery loop. Started lazily on first hit to /api/* in the
 * server runtime. Runs every DISCOVERY_INTERVAL_MIN minutes (default 15).
 * Skips if no API key is configured (heuristic mode would still produce
 * results, but unsolicited background work is undesirable then).
 */
export function ensureScheduler() {
  if (_started) return;
  _started = true;

  const minutes = Number(process.env.DISCOVERY_INTERVAL_MIN || '15');
  const ms = Math.max(2, minutes) * 60_000;

  // Kick once shortly after startup so the dashboard has fresh signals.
  setTimeout(() => {
    runDiscovery({ topN: 5 }).catch((err) => console.error('[scheduler] initial run failed', err));
  }, 30_000);

  _interval = setInterval(() => {
    runDiscovery({ topN: 5 }).catch((err) => console.error('[scheduler] periodic run failed', err));
  }, ms);

  // Don't keep the Node process alive solely for this timer.
  if (typeof _interval.unref === 'function') _interval.unref();
}
