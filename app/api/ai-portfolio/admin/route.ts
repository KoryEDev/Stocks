import { NextRequest } from 'next/server';
import { configureAccount, resetAccount } from '@/lib/ai-portfolio';
import { bad, ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? '');
    if (action === 'reset') {
      const baseCapital = Number(body?.baseCapital ?? 100000);
      const maxPositions = Number(body?.maxPositions ?? 12);
      resetAccount(
        isFinite(baseCapital) && baseCapital > 0 ? baseCapital : 100000,
        isFinite(maxPositions) && maxPositions > 0 ? Math.round(maxPositions) : 12,
      );
      return ok({ reset: true });
    }
    if (action === 'configure') {
      const baseCapital = Number(body?.baseCapital);
      const maxPositions = Number(body?.maxPositions);
      configureAccount({
        baseCapital: isFinite(baseCapital) ? baseCapital : undefined,
        maxPositions: isFinite(maxPositions) ? Math.round(maxPositions) : undefined,
      });
      return ok({ configured: true });
    }
    return bad('Unknown action. Use "reset" or "configure".');
  } catch (err) {
    return serverError(err);
  }
}
