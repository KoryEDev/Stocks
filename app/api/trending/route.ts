import { getTrending } from '@/lib/market';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const quotes = await getTrending();
    return ok(quotes);
  } catch (err) {
    return serverError(err);
  }
}
