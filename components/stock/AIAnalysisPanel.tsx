'use client';

import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { RatingPill, ScoreBar } from '@/components/ui/RatingPill';
import { Sparkles, Loader2, RefreshCw } from 'lucide-react';
import { fmtDateTime, fmtPrice } from '@/lib/format';
import type { AISignal } from '@/lib/types';

export function AIAnalysisPanel({ symbol }: { symbol: string }) {
  const [signal, setSignal] = useState<AISignal | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const r = await fetch(`/api/signals?symbol=${symbol}&limit=1`).then((x) => x.json());
      if (r.ok) setSignal(r.data?.[0] ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    setRunning(true);
    try {
      const r = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ symbol }),
      }).then((x) => x.json());
      if (r.ok) setSignal(r.data);
    } finally {
      setRunning(false);
    }
  }

  useEffect(() => {
    load();
  }, [symbol]);

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-glow" /> AI Analysis
          </span>
        }
        subtitle={
          signal
            ? `Generated ${fmtDateTime(signal.createdAt)} · confidence ${(signal.confidence ?? 0) * 100}%`
            : 'Run a fresh deep analysis'
        }
        action={
          <button onClick={refresh} disabled={running} className="btn-primary h-7 px-2.5 py-1 text-xs">
            {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            {running ? 'Analyzing…' : signal ? 'Re-analyze' : 'Analyze'}
          </button>
        }
      />
      <div className="space-y-4 p-4">
        {loading && !signal ? (
          <div className="flex items-center gap-2 text-sm text-fg-dim">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : !signal ? (
          <div className="text-center text-sm text-fg-dim">
            No analysis yet. Click <span className="text-fg">Analyze</span> to generate one.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <RatingPill rating={signal.rating} />
              <span className="stat-num text-[11px] text-fg-mute">Score {signal.score}/100</span>
              {signal.priceTarget != null ? (
                <span className="stat-num text-[11px] text-fg-mute">PT ${fmtPrice(signal.priceTarget)}</span>
              ) : null}
              {signal.horizon ? <span className="chip">{signal.horizon}</span> : null}
            </div>
            <ScoreBar score={signal.score} />
            <p className="text-[13px] leading-relaxed text-fg">{signal.thesis}</p>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Block title="Bull case" tone="bull" items={signal.bullCase} />
              <Block title="Bear case" tone="bear" items={signal.bearCase} />
              <Block title="Catalysts" tone="info" items={signal.catalysts} />
              <Block title="Risk factors" tone="warn" items={signal.riskFactors} />
            </div>

            {signal.fundamentalsBrief ? (
              <div className="rounded-md border border-border bg-bg-elev/40 p-3 text-[12px] text-fg-dim">
                <div className="mb-1 text-[10px] uppercase tracking-widest text-fg-mute">
                  Fundamentals brief
                </div>
                {signal.fundamentalsBrief}
              </div>
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
}

function Block({ title, items, tone }: { title: string; items: string[]; tone: 'bull' | 'bear' | 'info' | 'warn' }) {
  const dot =
    tone === 'bull' ? 'bg-bull' : tone === 'bear' ? 'bg-bear' : tone === 'info' ? 'bg-info' : 'bg-warn';
  return (
    <div className="rounded-md border border-border bg-bg-elev/30 p-3">
      <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-fg-dim">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} /> {title}
      </div>
      <ul className="space-y-1.5 text-[12px] text-fg-dim">
        {items.length === 0 ? <li className="text-fg-mute">—</li> : items.map((x, i) => <li key={i}>• {x}</li>)}
      </ul>
    </div>
  );
}
