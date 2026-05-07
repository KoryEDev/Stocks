'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { RatingPill, ScoreBar } from '@/components/ui/RatingPill';
import { Sparkles, Loader2, RefreshCw } from 'lucide-react';
import { fmtDateTime, fmtPrice } from '@/lib/format';
import type { AISignal } from '@/lib/types';

type Status = {
  running: boolean;
  last: { id: number; startedAt: string; finishedAt: string | null; universeN: number; surfacedN: number } | null;
  recent: AISignal[];
};

export default function DiscoveryPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [running, setRunning] = useState(false);

  async function load() {
    const res = await fetch('/api/discovery/status').then((r) => r.json());
    if (res.ok) setStatus(res.data);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, []);

  async function trigger() {
    setRunning(true);
    try {
      await fetch('/api/ai/discover', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ topN: 5 }),
      });
    } finally {
      setRunning(false);
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">AI Discovery</h1>
          <p className="text-[12px] text-fg-mute">
            Background scans of the universe. Tracked metrics inform AI ranking; top picks get full
            analysis.
          </p>
        </div>
        <button onClick={trigger} disabled={running || status?.running} className="btn-primary h-9 px-3">
          {running || status?.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          {status?.running ? 'Scanning…' : running ? 'Triggering…' : 'Run discovery'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KV label="Status" value={status?.running ? 'Running' : 'Idle'} />
        <KV label="Last run" value={fmtDateTime(status?.last?.finishedAt ?? status?.last?.startedAt)} />
        <KV label="Universe" value={status?.last?.universeN ?? '—'} />
        <KV label="Last surfaced" value={status?.last?.surfacedN ?? '—'} />
      </div>

      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-glow" /> Recent AI signals
            </span>
          }
          subtitle="Persisted from background scans and on-demand analysis"
        />
        <div className="divide-y divide-border/60">
          {(status?.recent ?? []).length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-fg-dim">
              No signals yet. Trigger a scan above.
            </div>
          ) : (
            status!.recent.map((s) => (
              <Link key={s.id} href={`/stocks/${s.symbol}`} className="block px-4 py-3 transition hover:bg-bg-hover/40">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[14px] font-semibold text-fg">{s.symbol}</span>
                    <RatingPill rating={s.rating} />
                    <span className="stat-num text-[11px] text-fg-mute">Score {s.score}</span>
                    {s.priceTarget != null ? (
                      <span className="stat-num text-[11px] text-fg-mute">PT ${fmtPrice(s.priceTarget)}</span>
                    ) : null}
                    {s.horizon ? <span className="chip">{s.horizon}</span> : null}
                  </div>
                  <div className="text-[11px] text-fg-mute">{fmtDateTime(s.createdAt)}</div>
                </div>
                <p className="mt-1.5 line-clamp-3 text-[12px] text-fg-dim">{s.thesis}</p>
                <ScoreBar score={s.score} className="mt-2" />
              </Link>
            ))
          )}
        </div>
      </Panel>
    </div>
  );
}

function KV({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="panel px-4 py-3">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="stat-num mt-1 text-lg font-semibold text-fg">{value as any}</div>
    </div>
  );
}
