import { NextResponse } from 'next/server';

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

export function serverError(err: unknown) {
  const message = err instanceof Error ? err.message : 'Internal error';
  console.error('[api]', err);
  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}

export function parseSymbols(value: string | null): string[] {
  if (!value) return [];
  return Array.from(
    new Set(
      value
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    ),
  );
}
