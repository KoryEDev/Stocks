import { getQuotes } from '@/lib/market';
import { ok, serverError } from '@/lib/http';
import { getUniverse } from '@/lib/universe';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Sector heatmap aggregating universe quotes by sector.
export async function GET() {
  try {
    const symbols = getUniverse().filter((s) => !s.startsWith('^') && !['SPY', 'QQQ', 'IWM', 'DIA', 'VTI'].includes(s));
    const quotes = await getQuotes(symbols);

    const bySector = new Map<string, { symbols: { symbol: string; changePct: number; marketCap: number }[] }>();
    for (const q of quotes) {
      const sector = q.sector || 'Unknown';
      if (!bySector.has(sector)) bySector.set(sector, { symbols: [] });
      bySector.get(sector)!.symbols.push({
        symbol: q.symbol,
        changePct: q.changePct ?? 0,
        marketCap: q.marketCap ?? 0,
      });
    }

    const sectors = Array.from(bySector.entries())
      .map(([sector, v]) => {
        const totalCap = v.symbols.reduce((a, b) => a + (b.marketCap || 0), 0) || 1;
        const weightedChange =
          v.symbols.reduce((a, b) => a + (b.changePct || 0) * (b.marketCap || 0), 0) / totalCap;
        return {
          sector,
          weightedChangePct: weightedChange,
          symbols: v.symbols.sort((a, b) => (b.marketCap || 0) - (a.marketCap || 0)),
        };
      })
      .sort((a, b) => b.weightedChangePct - a.weightedChangePct);

    return ok({ sectors });
  } catch (err) {
    return serverError(err);
  }
}
