import { NextRequest } from 'next/server';
import { getQuote } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    if (!symbol) return bad('symbol is required');
    const q = await getQuote(symbol);
    if (!q) return bad('Quote not found', 404);
    return ok(q);
  } catch (err) {
    return serverError(err);
  }
}
