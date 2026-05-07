import { NextRequest } from 'next/server';
import { searchSymbols } from '@/lib/market';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get('q') ?? '';
    const limit = Number(req.nextUrl.searchParams.get('limit') ?? 10);
    if (!q.trim()) return ok([]);
    const res = await searchSymbols(q, isFinite(limit) ? limit : 10);
    return ok(res);
  } catch (err) {
    return serverError(err);
  }
}
