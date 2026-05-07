'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { Bot, ArrowRight } from 'lucide-react';
import { fmtCompact, fmtPct, colorForChange } from '@/lib/format';

export function AIPortfolioCard() {
  const [s, setS] = useState<any>(null);
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch('/api/ai-portfolio').then((r) => r.json());
        if (alive && res.ok) setS(res.data);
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
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Bot className="h-4 w-4 text-accent-glow" /> AI Portfolio
          </span>
        }
        subtitle={s ? `${s.summary.openCount} open · ${fmtPct((s.summary.totalReturnPct ?? 0) * 100)} since start` : 'Autonomous paper trader'}
        action={
          <Link href="/ai-portfolio" className="text-[11px] text-fg-mute hover:text-fg">
            Open <ArrowRight className="ml-0.5 inline h-3 w-3" />
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 p-4 text-[12px]">
        <Stat label="Equity" value={s ? fmtCompact(s.summary.equity) : '—'} />
        <Stat label="Cash" value={s ? fmtCompact(s.summary.cash) : '—'} />
        <Stat
          label="Unrealized"
          value={s ? <span className={colorForChange(s.summary.unrealizedPl)}>{fmtCompact(s.summary.unrealizedPl)}</span> : '—'}
        />
        <Stat
          label="Realized"
          value={s ? <span className={colorForChange(s.summary.realizedPl)}>{fmtCompact(s.summary.realizedPl)}</span> : '—'}
        />
      </div>
      {s && s.recentActions?.length ? (
        <div className="border-t border-border/60 px-4 py-2">
          <div className="text-[10px] uppercase tracking-widest text-fg-mute">Latest action</div>
          <div className="mt-1 line-clamp-1 text-[12px] text-fg-dim">
            <span className="font-mono font-semibold text-fg">{s.recentActions[0].kind}</span>
            {s.recentActions[0].symbol ? <span className="ml-1 font-mono text-fg">{s.recentActions[0].symbol}</span> : null}
            {s.recentActions[0].reason ? <span className="ml-1">— {s.recentActions[0].reason}</span> : null}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-bg-elev/30 px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="stat-num mt-0.5 text-base font-semibold text-fg">{value}</div>
    </div>
  );
}
