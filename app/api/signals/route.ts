import { NextRequest } from 'next/server';
import { listSignals } from '@/lib/repositories';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbol = req.nextUrl.searchParams.get('symbol') ?? undefined;
    const limit = Number(req.nextUrl.searchParams.get('limit') ?? 50);
    const items = listSignals({ symbol, limit: isFinite(limit) ? limit : 50 });
    return ok(items);
  } catch (err) {
    return serverError(err);
  }
}
