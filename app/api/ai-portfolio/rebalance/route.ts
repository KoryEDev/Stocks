import { isManagerRunning, runManager } from '@/lib/ai-portfolio';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const maxDuration = 300;

export async function POST() {
  try {
    if (isManagerRunning()) {
      return ok({ status: 'already_running' }, { status: 202 });
    }
    const result = await runManager();
    return ok(result);
  } catch (err) {
    return serverError(err);
  }
}
