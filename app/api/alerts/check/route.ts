import { listAlerts, markAlertTriggered } from '@/lib/repositories';
import { getHistorical, getQuotes } from '@/lib/market';
import { rsi } from '@/lib/indicators';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST() {
  try {
    const active = listAlerts(true);
    if (!active.length) return ok({ checked: 0, triggered: [] });

    const symbols = Array.from(new Set(active.map((a) => a.symbol)));
    const quotes = await getQuotes(symbols);
    const quoteBy = new Map(quotes.map((q) => [q.symbol, q]));

    // RSI cache per symbol so multiple alerts share work.
    const rsiBy = new Map<string, number | null>();
    async function rsiFor(sym: string): Promise<number | null> {
      if (rsiBy.has(sym)) return rsiBy.get(sym) ?? null;
      const candles = await getHistorical(sym, '6mo', '1d');
      const closes = candles.map((c) => c.close);
      const r = rsi(closes, 14);
      const v = r[r.length - 1];
      const out = isFinite(v) ? v : null;
      rsiBy.set(sym, out);
      return out;
    }

    const triggered: { id: number; symbol: string; kind: string; threshold: number; current: number | null }[] = [];

    for (const a of active) {
      const q = quoteBy.get(a.symbol);
      if (!q) continue;
      let current: number | null = null;
      let fired = false;
      switch (a.kind) {
        case 'PRICE_ABOVE':
          current = q.price ?? null;
          fired = current != null && current >= a.threshold;
          break;
        case 'PRICE_BELOW':
          current = q.price ?? null;
          fired = current != null && current <= a.threshold;
          break;
        case 'PCT_CHANGE':
          current = q.changePct ?? null;
          fired = current != null && Math.abs(current) >= Math.abs(a.threshold);
          break;
        case 'RSI_ABOVE':
          current = await rsiFor(a.symbol);
          fired = current != null && current >= a.threshold;
          break;
        case 'RSI_BELOW':
          current = await rsiFor(a.symbol);
          fired = current != null && current <= a.threshold;
          break;
      }
      if (fired) {
        markAlertTriggered(a.id);
        triggered.push({ id: a.id, symbol: a.symbol, kind: a.kind, threshold: a.threshold, current });
      }
    }

    return ok({ checked: active.length, triggered });
  } catch (err) {
    return serverError(err);
  }
}
