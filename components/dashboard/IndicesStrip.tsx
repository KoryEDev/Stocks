'use client';

import { useEffect, useState } from 'react';
import { fmtPct, fmtPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Quote } from '@/lib/types';

const LABELS: Record<string, string> = {
  '^GSPC': 'S&P 500',
  '^IXIC': 'Nasdaq 100',
  '^DJI': 'Dow Jones',
  '^RUT': 'Russell 2000',
  '^VIX': 'VIX',
};

export function IndicesStrip() {
  const [data, setData] = useState<Quote[]>([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch('/api/indices');
        const json = await res.json();
        if (alive && json.ok) setData(json.data);
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {(data.length ? data : Object.keys(LABELS).map((s) => ({ symbol: s }) as Quote)).map((q) => (
        <div key={q.symbol} className="panel px-3 py-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-widest text-fg-mute">
              {LABELS[q.symbol] ?? q.symbol}
            </div>
            <span
              className={cn(
                'stat-num text-[11px] font-medium',
                (q.changePct ?? 0) > 0 ? 'text-bull' : (q.changePct ?? 0) < 0 ? 'text-bear' : 'text-fg-mute',
              )}
            >
              {q.changePct != null ? fmtPct(q.changePct) : '—'}
            </span>
          </div>
          <div className="mt-1 stat-num text-lg font-semibold text-fg">
            {q.price != null ? fmtPrice(q.price) : <span className="skeleton inline-block h-5 w-20" />}
          </div>
        </div>
      ))}
    </div>
  );
}
