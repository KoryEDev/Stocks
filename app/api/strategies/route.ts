import { listStrategies } from '@/lib/strategies';
import { ok } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  return ok({ strategies: listStrategies() });
}
