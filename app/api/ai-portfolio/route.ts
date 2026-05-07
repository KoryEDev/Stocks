import { getPortfolioState, isManagerRunning } from '@/lib/ai-portfolio';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 60;

export async function GET() {
  try {
    const state = await getPortfolioState();
    return ok({ ...state, running: isManagerRunning() });
  } catch (err) {
    return serverError(err);
  }
}
