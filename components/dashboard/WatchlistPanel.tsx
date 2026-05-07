'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fmtPct, fmtPrice, fmtVolume, colorForChange } from '@/lib/format';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { Sparkline } from '@/components/ui/Sparkline';
import { X, Plus, ListChecks } from 'lucide-react';
import type { Quote, WatchlistItem } from '@/lib/types';

type Row = Quote & { spark: number[] };

export function WatchlistPanel() {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [adding, setAdding] = useState('');

  async function refresh() {
    const res = await fetch('/api/watchlist');
    const json = await res.json();
    if (json.ok) setItems(json.data);
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      if (items.length === 0) {
        setRows([]);
        return;
      }
      const symbols = items.map((i) => i.symbol);
      const [qRes, ...histRes] = await Promise.all([
        fetch(`/api/quotes?symbols=${symbols.join(',')}`).then((r) => r.json()),
        ...symbols.map((s) =>
          fetch(`/api/historical?symbol=${s}&range=1mo&interval=1d`).then((r) => r.json()),
        ),
      ]);
      const quotes: Quote[] = qRes.ok ? qRes.data : [];
      const sparkBy = new Map<string, number[]>();
      symbols.forEach((s, i) => {
        const r = histRes[i];
        if (r?.ok) sparkBy.set(s, (r.data.candles ?? []).map((c: any) => c.close));
      });
      if (!alive) return;
      setRows(quotes.map((q) => ({ ...q, spark: sparkBy.get(q.symbol) ?? [] })));
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [items]);

  async function add() {
    const sym = adding.trim().toUpperCase();
    if (!sym) return;
    setAdding('');
    await fetch('/api/watchlist', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ symbol: sym }),
    });
    refresh();
  }

  async function remove(symbol: string) {
    await fetch(`/api/watchlist?symbol=${symbol}`, { method: 'DELETE' });
    refresh();
  }

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-accent-glow" /> Watchlist
          </span>
        }
        subtitle={`${items.length} symbol${items.length === 1 ? '' : 's'} · auto-refresh 30s`}
        action={
          <div className="flex items-center gap-1.5">
            <input
              value={adding}
              onChange={(e) => setAdding(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder="Add ticker"
              className="input h-7 w-28 px-2 py-1 text-xs"
            />
            <button onClick={add} className="btn h-7 px-2 py-1 text-xs">
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>
        }
      />
      <div className="max-h-[440px] overflow-auto">
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-fg-dim">
            Add tickers to track them in real time. The AI discovery engine will surface fresh ideas on the dashboard.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-bg-panel/95 backdrop-blur">
              <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
                <th className="px-4 py-2 text-left font-medium">Symbol</th>
                <th className="px-2 py-2 text-right font-medium">Price</th>
                <th className="px-2 py-2 text-right font-medium">Chg %</th>
                <th className="px-2 py-2 text-right font-medium">Vol</th>
                <th className="px-2 py-2 text-right font-medium">1M</th>
                <th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.symbol} className="group border-t border-border/60 hover:bg-bg-hover/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/stocks/${r.symbol}`} className="block">
                      <div className="font-mono text-[13px] font-semibold text-fg">{r.symbol}</div>
                      <div className="line-clamp-1 max-w-[160px] text-[11px] text-fg-mute">
                        {r.shortName ?? r.longName ?? ''}
                      </div>
                    </Link>
                  </td>
                  <td className="stat-num px-2 py-2.5 text-right text-fg">{fmtPrice(r.price)}</td>
                  <td className={`stat-num px-2 py-2.5 text-right ${colorForChange(r.changePct)}`}>
                    {fmtPct(r.changePct)}
                  </td>
                  <td className="stat-num px-2 py-2.5 text-right text-fg-dim">{fmtVolume(r.volume)}</td>
                  <td className="px-2 py-2.5 text-right">
                    <Sparkline values={r.spark} width={80} height={26} />
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <button
                      aria-label={`Remove ${r.symbol}`}
                      onClick={() => remove(r.symbol)}
                      className="rounded p-1 text-fg-mute opacity-0 transition group-hover:opacity-100 hover:bg-bg-elev hover:text-bear"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Panel>
  );
}
