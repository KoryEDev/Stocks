import { NextRequest } from 'next/server';
import { getQuotes } from '@/lib/market';
import { bad, ok, parseSymbols, serverError } from '@/lib/http';
import { ensureScheduler } from '@/lib/scheduler';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    ensureScheduler();
    const symbols = parseSymbols(req.nextUrl.searchParams.get('symbols'));
    if (symbols.length === 0) return bad('symbols is required');
    const quotes = await getQuotes(symbols);
    return ok(quotes);
  } catch (err) {
    return serverError(err);
  }
}
