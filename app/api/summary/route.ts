import { NextRequest } from 'next/server';
import { getSummary } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    if (!symbol) return bad('symbol is required');
    const s = await getSummary(symbol);
    return ok(s);
  } catch (err) {
    return serverError(err);
  }
}
