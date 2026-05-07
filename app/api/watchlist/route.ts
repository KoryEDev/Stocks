import { NextRequest } from 'next/server';
import { addToWatchlist, listWatchlist, removeFromWatchlist } from '@/lib/repositories';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    return ok(listWatchlist());
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = String(body?.symbol ?? '').trim().toUpperCase();
    if (!symbol) return bad('symbol is required');
    const note = body?.note ? String(body.note) : undefined;
    const item = addToWatchlist(symbol, note);
    return ok(item);
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    if (!symbol) return bad('symbol is required');
    removeFromWatchlist(symbol);
    return ok({ removed: symbol.toUpperCase() });
  } catch (err) {
    return serverError(err);
  }
}
