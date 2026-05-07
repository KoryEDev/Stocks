import { NextRequest } from 'next/server';
import {
  closePosition,
  deletePosition,
  listPositions,
  openPosition,
} from '@/lib/repositories';
import { getQuotes } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const includeClosed = req.nextUrl.searchParams.get('all') === '1';
    const positions = listPositions(includeClosed);
    const symbols = Array.from(new Set(positions.map((p) => p.symbol)));
    const quotes = symbols.length ? await getQuotes(symbols) : [];
    const priceBy = new Map(quotes.map((q) => [q.symbol, q.price ?? null]));

    const enriched = positions.map((p) => {
      const cur = p.closedAt ? p.closePrice ?? null : priceBy.get(p.symbol) ?? null;
      const cost = p.avgCost * p.quantity;
      const value = cur != null ? cur * p.quantity : null;
      const pl = value != null ? value - cost : null;
      const plPct = pl != null && cost > 0 ? pl / cost : null;
      return { ...p, currentPrice: cur, marketValue: value, costBasis: cost, pl, plPct };
    });

    let totalCost = 0;
    let totalValue = 0;
    let totalPl = 0;
    let openCount = 0;
    for (const p of enriched) {
      if (p.closedAt) continue;
      openCount++;
      totalCost += p.costBasis;
      if (p.marketValue != null) totalValue += p.marketValue;
      if (p.pl != null) totalPl += p.pl;
    }

    return ok({
      positions: enriched,
      summary: {
        openCount,
        totalCostBasis: totalCost,
        totalMarketValue: totalValue,
        totalPl,
        totalPlPct: totalCost > 0 ? totalPl / totalCost : 0,
      },
    });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = String(body?.symbol ?? '').trim().toUpperCase();
    const quantity = Number(body?.quantity);
    const price = Number(body?.price);
    if (!symbol) return bad('symbol is required');
    if (!isFinite(quantity) || quantity <= 0) return bad('quantity must be > 0');
    if (!isFinite(price) || price <= 0) return bad('price must be > 0');
    const notes = body?.notes ? String(body.notes) : undefined;
    const pos = openPosition({ symbol, quantity, price, notes });
    return ok(pos);
  } catch (err) {
    return serverError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = Number(body?.id);
    const price = Number(body?.price);
    if (!isFinite(id)) return bad('id required');
    if (!isFinite(price) || price <= 0) return bad('price must be > 0');
    const pos = closePosition(id, price);
    return ok(pos);
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!isFinite(id)) return bad('id required');
    deletePosition(id);
    return ok({ removed: id });
  } catch (err) {
    return serverError(err);
  }
}
