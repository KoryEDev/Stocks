import { isDiscoveryRunning } from '@/lib/discovery';
import { lastDiscoveryRun, listSignals } from '@/lib/repositories';
import { ok, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    return ok({
      running: isDiscoveryRunning(),
      last: lastDiscoveryRun(),
      recent: listSignals({ limit: 10 }),
    });
  } catch (err) {
    return serverError(err);
  }
}
