'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { Activity } from 'lucide-react';
import { fmtPct, fmtCompact, colorForChange } from '@/lib/format';

type SectorData = {
  sectors: {
    sector: string;
    weightedChangePct: number;
    symbols: { symbol: string; changePct: number; marketCap: number }[];
  }[];
};

function tone(pct: number): string {
  // Map [-3,+3] to color intensity
  const v = Math.max(-3, Math.min(3, pct));
  if (v >= 0) {
    const a = (v / 3) * 0.7 + 0.1;
    return `rgba(34,197,94,${a.toFixed(3)})`;
  } else {
    const a = (-v / 3) * 0.7 + 0.1;
    return `rgba(239,68,68,${a.toFixed(3)})`;
  }
}

export default function HeatmapPage() {
  const [data, setData] = useState<SectorData | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const res = await fetch('/api/heatmap').then((r) => r.json());
      if (alive && res.ok) setData(res.data);
    }
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Sector Heatmap</h1>
        <p className="text-[12px] text-fg-mute">Market-cap weighted intraday performance by sector. Click any tile to dive in.</p>
      </div>

      {!data ? (
        <Panel>
          <div className="px-4 py-12 text-center text-sm text-fg-dim">Loading…</div>
        </Panel>
      ) : (
        <div className="space-y-4">
          {data.sectors.map((s) => (
            <Panel key={s.sector}>
              <PanelHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    <Activity className="h-4 w-4 text-info" /> {s.sector}
                  </span>
                }
                action={
                  <span className={`stat-num text-sm font-semibold ${colorForChange(s.weightedChangePct)}`}>
                    {fmtPct(s.weightedChangePct)}
                  </span>
                }
              />
              <div className="grid grid-cols-3 gap-1 p-2 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10">
                {s.symbols.slice(0, 30).map((c) => (
                  <Link
                    key={c.symbol}
                    href={`/stocks/${c.symbol}`}
                    className="group flex flex-col items-center justify-center rounded-md p-2 transition hover:scale-[1.03]"
                    style={{ backgroundColor: tone(c.changePct), border: '1px solid #1f2632' }}
                  >
                    <span className="font-mono text-[12px] font-semibold text-fg">{c.symbol}</span>
                    <span className="stat-num text-[11px] text-fg">{fmtPct(c.changePct)}</span>
                    <span className="stat-num text-[10px] text-fg-mute">{fmtCompact(c.marketCap)}</span>
                  </Link>
                ))}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
