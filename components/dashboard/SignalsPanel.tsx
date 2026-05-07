'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { RatingPill, ScoreBar } from '@/components/ui/RatingPill';
import { Sparkles, Loader2, RefreshCw } from 'lucide-react';
import { fmtDateTime } from '@/lib/format';
import type { AISignal } from '@/lib/types';

export function SignalsPanel() {
  const [signals, setSignals] = useState<AISignal[]>([]);
  const [running, setRunning] = useState(false);
  const [last, setLast] = useState<any>(null);

  async function refresh() {
    const [sRes, dRes] = await Promise.all([
      fetch('/api/signals?limit=8').then((r) => r.json()),
      fetch('/api/discovery/status').then((r) => r.json()),
    ]);
    if (sRes.ok) setSignals(sRes.data);
    if (dRes.ok) {
      setRunning(dRes.data.running);
      setLast(dRes.data.last);
    }
  }

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 30_000);
    return () => clearInterval(t);
  }, []);

  async function trigger() {
    setRunning(true);
    try {
      await fetch('/api/ai/discover', { method: 'POST', body: JSON.stringify({ topN: 5 }) });
    } catch {}
    refresh();
  }

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-glow" /> AI Signals
          </span>
        }
        subtitle={
          last
            ? `Last scan ${fmtDateTime(last.finishedAt ?? last.startedAt)} · ${last.surfacedN} ideas surfaced`
            : 'Background scan finds & analyzes new ideas every 15m'
        }
        action={
          <button onClick={trigger} disabled={running} className="btn-primary h-7 px-2.5 py-1 text-xs">
            {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            {running ? 'Scanning…' : 'Run now'}
          </button>
        }
      />
      <div className="divide-y divide-border/60">
        {signals.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-fg-dim">
            No signals yet. Trigger a scan or set ANTHROPIC_API_KEY to enable AI analysis.
          </div>
        ) : (
          signals.map((s) => (
            <Link
              key={s.id}
              href={`/stocks/${s.symbol}`}
              className="block px-4 py-3 transition hover:bg-bg-hover/40"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[13px] font-semibold text-fg">{s.symbol}</span>
                  <RatingPill rating={s.rating} />
                  <span className="stat-num text-[11px] text-fg-mute">Score {s.score}</span>
                </div>
                <div className="text-[11px] text-fg-mute">{fmtDateTime(s.createdAt)}</div>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[12px] text-fg-dim">{s.thesis}</p>
              <ScoreBar score={s.score} className="mt-2" />
            </Link>
          ))
        )}
      </div>
    </Panel>
  );
}
