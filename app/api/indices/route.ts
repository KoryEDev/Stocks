import { getQuotes } from '@/lib/market';
import { ok, serverError } from '@/lib/http';
import { INDEX_TICKERS } from '@/lib/universe';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const quotes = await getQuotes(INDEX_TICKERS);
    return ok(quotes);
  } catch (err) {
    return serverError(err);
  }
}
