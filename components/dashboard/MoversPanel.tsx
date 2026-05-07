'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtPct, fmtPrice, colorForChange } from '@/lib/format';
import { TrendingUp, TrendingDown } from 'lucide-react';
import type { Quote } from '@/lib/types';

export function MoversPanel({ limit = 8 }: { limit?: number }) {
  const [trending, setTrending] = useState<Quote[]>([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch('/api/trending').then((r) => r.json());
        if (alive && res.ok) setTrending(res.data);
      } catch {}
    }
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const winners = useMemo(
    () =>
      [...trending]
        .filter((q) => q.changePct != null)
        .sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0))
        .slice(0, limit),
    [trending, limit],
  );
  const losers = useMemo(
    () =>
      [...trending]
        .filter((q) => q.changePct != null)
        .sort((a, b) => (a.changePct ?? 0) - (b.changePct ?? 0))
        .slice(0, limit),
    [trending, limit],
  );

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Mover title="Top Movers" tone="bull" rows={winners} />
      <Mover title="Worst Movers" tone="bear" rows={losers} />
    </div>
  );
}

function Mover({ title, tone, rows }: { title: string; tone: 'bull' | 'bear'; rows: Quote[] }) {
  const Icon = tone === 'bull' ? TrendingUp : TrendingDown;
  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Icon className={`h-4 w-4 ${tone === 'bull' ? 'text-bull' : 'text-bear'}`} />
            {title}
          </span>
        }
        subtitle="Trending US equities"
      />
      <div className="divide-y divide-border/60">
        {rows.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-fg-dim">Loading…</div>
        ) : (
          rows.map((q) => (
            <Link
              key={q.symbol}
              href={`/stocks/${q.symbol}`}
              className="flex items-center justify-between px-4 py-2.5 transition hover:bg-bg-hover/40"
            >
              <div>
                <div className="font-mono text-[13px] font-semibold text-fg">{q.symbol}</div>
                <div className="line-clamp-1 max-w-[200px] text-[11px] text-fg-mute">
                  {q.shortName ?? q.longName ?? ''}
                </div>
              </div>
              <div className="text-right">
                <div className="stat-num text-sm text-fg">{fmtPrice(q.price)}</div>
                <div className={`stat-num text-[11px] ${colorForChange(q.changePct)}`}>
                  {fmtPct(q.changePct)}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </Panel>
  );
}
