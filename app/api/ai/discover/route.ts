import { NextRequest } from 'next/server';
import { isDiscoveryRunning, runDiscovery } from '@/lib/discovery';
import { lastDiscoveryRun } from '@/lib/repositories';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    if (isDiscoveryRunning()) {
      return ok({ status: 'already_running', last: lastDiscoveryRun() }, { status: 202 });
    }
    const body = await req.json().catch(() => ({}));
    const topN = Number(body?.topN ?? 5);
    const result = await runDiscovery({ topN: isFinite(topN) ? topN : 5 });
    return ok(result);
  } catch (err) {
    return serverError(err);
  }
}

export async function GET() {
  try {
    return ok({ running: isDiscoveryRunning(), last: lastDiscoveryRun() });
  } catch (err) {
    return serverError(err);
  }
}
