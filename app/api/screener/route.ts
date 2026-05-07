import { NextRequest } from 'next/server';
import { runScreener, type ScreenerFilters } from '@/lib/screener';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as ScreenerFilters;
    const rows = await runScreener(body || {});
    return ok(rows);
  } catch (err) {
    return serverError(err);
  }
}

export async function GET() {
  try {
    const rows = await runScreener({});
    return ok(rows);
  } catch (err) {
    return serverError(err);
  }
}
