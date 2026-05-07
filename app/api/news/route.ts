import { NextRequest } from 'next/server';
import { getNews } from '@/lib/market';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol');
    const count = Number(req.nextUrl.searchParams.get('count') ?? 12);
    if (!symbol) return bad('symbol is required');
    const news = await getNews(symbol, isFinite(count) ? count : 12);
    return ok(news);
  } catch (err) {
    return serverError(err);
  }
}
