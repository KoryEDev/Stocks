import { NextRequest } from 'next/server';
import { getHistorical } from '@/lib/market';
import { returns } from '@/lib/indicators';
import { bad, ok, parseSymbols, serverError } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const symbols = parseSymbols(req.nextUrl.searchParams.get('symbols'));
    if (symbols.length < 2) return bad('Provide at least 2 symbols');
    const range = (req.nextUrl.searchParams.get('range') ?? '6mo') as any;

    const series = await Promise.all(
      symbols.map(async (s) => {
        const c = await getHistorical(s, range, '1d');
        return { symbol: s, returns: returns(c.map((x) => x.close)).filter((v) => isFinite(v)) };
      }),
    );

    // Align by min length.
    const minLen = Math.min(...series.map((s) => s.returns.length));
    if (minLen < 5) return bad('Not enough overlapping history', 422);
    const aligned = series.map((s) => s.returns.slice(s.returns.length - minLen));

    const matrix: number[][] = [];
    for (let i = 0; i < aligned.length; i++) {
      matrix.push([]);
      for (let j = 0; j < aligned.length; j++) {
        matrix[i].push(corr(aligned[i], aligned[j]));
      }
    }

    return ok({ symbols, matrix });
  } catch (err) {
    return serverError(err);
  }
}

function corr(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const meanA = a.reduce((x, y) => x + y, 0) / n;
  const meanB = b.reduce((x, y) => x + y, 0) / n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const den = Math.sqrt(denA * denB);
  return den === 0 ? 0 : num / den;
}
