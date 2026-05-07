'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Loader2, Play, Info, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmtPct, fmtPrice, colorForChange, fmtCompact } from '@/lib/format';
import { ScoreBar } from '@/components/ui/RatingPill';
import { POOL_LABELS, type PoolId, ALL_POOL_IDS } from '@/lib/pools';

export type StrategyListing = {
  id: string;
  name: string;
  category: string;
  tagline: string;
  detail: string;
  source?: string;
  defaultPool: PoolId;
};

export type StrategyHit = {
  symbol: string;
  name?: string;
  sector?: string | null;
  price: number | null;
  changePct: number | null;
  marketCap: number | null;
  score: number;
  reasons: string[];
};

const CATEGORY_TONE: Record<string, string> = {
  value: 'border-info/40 bg-info/10 text-info',
  quality: 'border-accent/40 bg-accent/10 text-accent-glow',
  growth: 'border-bull/40 bg-bull/10 text-bull',
  momentum: 'border-warn/40 bg-warn/10 text-warn',
  mean_reversion: 'border-info/40 bg-info/10 text-info',
  income: 'border-bull/40 bg-bull/10 text-bull',
  special: 'border-bear/40 bg-bear/10 text-bear',
};

const CATEGORY_LABEL: Record<string, string> = {
  value: 'Value',
  quality: 'Quality',
  growth: 'Growth',
  momentum: 'Momentum',
  mean_reversion: 'Mean Reversion',
  income: 'Income',
  special: 'Special',
};

export function StrategyCard({ strat }: { strat: StrategyListing }) {
  const [open, setOpen] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [running, setRunning] = useState(false);
  const [pool, setPool] = useState<PoolId>(strat.defaultPool);
  const [hits, setHits] = useState<StrategyHit[] | null>(null);
  const [meta, setMeta] = useState<{ scanned: number; matches: number } | null>(null);

  async function run() {
    setRunning(true);
    setHits(null);
    setOpen(true);
    try {
      const res = await fetch('/api/strategies/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: strat.id, pool, max: 20 }),
      }).then((r) => r.json());
      if (res.ok) {
        setHits(res.data.hits);
        setMeta({ scanned: res.data.scanned, matches: res.data.matches });
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="panel overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn('chip', CATEGORY_TONE[strat.category])}>
                {CATEGORY_LABEL[strat.category] ?? strat.category}
              </span>
              <h3 className="text-base font-semibold tracking-tight text-fg">{strat.name}</h3>
            </div>
            <p className="mt-1.5 text-[13px] leading-relaxed text-fg-dim">{strat.tagline}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={pool}
            onChange={(e) => setPool(e.target.value as PoolId)}
            className="input h-8 w-auto px-2 py-1 text-xs"
          >
            {ALL_POOL_IDS.map((id) => (
              <option key={id} value={id}>
                {POOL_LABELS[id]}
              </option>
            ))}
          </select>
          <button onClick={run} disabled={running} className="btn-primary h-8 px-3 text-xs">
            {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
            {running ? 'Scanning…' : hits ? 'Re-run' : 'Run screen'}
          </button>
          <button
            onClick={() => setShowDetail((s) => !s)}
            className="text-[11px] text-fg-mute hover:text-fg"
          >
            <Info className="mr-1 inline h-3 w-3" />
            {showDetail ? 'Hide details' : 'How it works'}
          </button>
        </div>

        {showDetail ? (
          <div className="mt-3 rounded-md border border-border bg-bg-elev/40 p-3 text-[12px] leading-relaxed text-fg-dim">
            {strat.detail}
            {strat.source ? <div className="mt-2 text-[11px] text-fg-mute">Source: {strat.source}</div> : null}
          </div>
        ) : null}
      </div>

      {open ? (
        <div className="border-t border-border bg-bg-elev/30">
          {meta ? (
            <div className="flex items-center justify-between px-4 py-2 text-[11px] text-fg-mute">
              <span>
                Scanned {meta.scanned} · {meta.matches} match{meta.matches === 1 ? '' : 'es'}
              </span>
              <button onClick={() => setOpen(false)} className="hover:text-fg">
                <ChevronDown className="h-3.5 w-3.5 rotate-180" />
              </button>
            </div>
          ) : null}

          {running && !hits ? (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-fg-dim">
              <Loader2 className="h-4 w-4 animate-spin" /> Running screen across {POOL_LABELS[pool]}…
            </div>
          ) : hits && hits.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-fg-dim">
              No matches in this pool. Try another pool or loosen the strategy.
            </div>
          ) : hits ? (
            <ul className="divide-y divide-border/60">
              {hits.map((h) => (
                <li key={h.symbol}>
                  <Link
                    href={`/stocks/${h.symbol}`}
                    className="flex flex-col gap-1.5 px-4 py-3 transition hover:bg-bg-hover/40"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-fg">
                          {h.symbol}
                        </span>
                        <span className="line-clamp-1 max-w-[260px] text-[11px] text-fg-mute">
                          {h.name}
                        </span>
                        <ExternalLink className="h-3 w-3 text-fg-mute" />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="stat-num text-[12px] text-fg">{fmtPrice(h.price)}</span>
                        <span className={cn('stat-num text-[12px]', colorForChange(h.changePct))}>
                          {fmtPct(h.changePct)}
                        </span>
                        <span className="stat-num text-[12px] text-fg-dim">
                          {fmtCompact(h.marketCap)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <ScoreBar score={h.score} className="w-32" />
                      <span className="stat-num text-[11px] text-fg-mute">Score {h.score}</span>
                    </div>
                    <ul className="text-[11px] text-fg-dim">
                      {h.reasons.slice(0, 3).map((r, i) => (
                        <li key={i}>· {r}</li>
                      ))}
                    </ul>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
