import { NextRequest } from 'next/server';
import { createAlert, deleteAlert, listAlerts, setAlertActive } from '@/lib/repositories';
import { bad, ok, serverError } from '@/lib/http';
import type { Alert } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const KINDS: Alert['kind'][] = [
  'PRICE_ABOVE',
  'PRICE_BELOW',
  'PCT_CHANGE',
  'RSI_ABOVE',
  'RSI_BELOW',
];

export async function GET(req: NextRequest) {
  try {
    const activeOnly = req.nextUrl.searchParams.get('active') === '1';
    return ok(listAlerts(activeOnly));
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const symbol = String(body?.symbol ?? '').trim().toUpperCase();
    const kind = String(body?.kind ?? '') as Alert['kind'];
    const threshold = Number(body?.threshold);
    if (!symbol) return bad('symbol is required');
    if (!KINDS.includes(kind)) return bad('invalid kind');
    if (!isFinite(threshold)) return bad('threshold required');
    return ok(createAlert({ symbol, kind, threshold }));
  } catch (err) {
    return serverError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const id = Number(body?.id);
    const active = Boolean(body?.active);
    if (!isFinite(id)) return bad('id required');
    setAlertActive(id, active);
    return ok({ id, active });
  } catch (err) {
    return serverError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!isFinite(id)) return bad('id required');
    deleteAlert(id);
    return ok({ removed: id });
  } catch (err) {
    return serverError(err);
  }
}
