import { NextRequest } from 'next/server';
import { ALL_POOL_IDS, type PoolId } from '@/lib/scanner';
import { runStrategy } from '@/lib/strategy-runner';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = String(body?.id ?? '');
    if (!id) return bad('id is required');
    const pool = ALL_POOL_IDS.includes(body?.pool) ? (body.pool as PoolId) : undefined;
    const max = Number(body?.max);
    const result = await runStrategy(id, { pool, max: isFinite(max) ? max : undefined });
    return ok(result);
  } catch (err) {
    return serverError(err);
  }
}
