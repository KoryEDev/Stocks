'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtPct, fmtPrice, fmtCompact, colorForChange } from '@/lib/format';
import { Briefcase, Plus, Loader2, X } from 'lucide-react';

type Position = {
  id: number;
  symbol: string;
  quantity: number;
  avgCost: number;
  openedAt: string;
  closedAt?: string | null;
  closePrice?: number | null;
  notes?: string | null;
  currentPrice: number | null;
  marketValue: number | null;
  costBasis: number;
  pl: number | null;
  plPct: number | null;
};

export default function PortfolioPage() {
  const [data, setData] = useState<{ positions: Position[]; summary: any } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const [form, setForm] = useState({ symbol: '', quantity: '', price: '', notes: '' });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/portfolio${showClosed ? '?all=1' : ''}`).then((r) => r.json());
      if (res.ok) setData(res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showClosed]);

  async function buy() {
    if (!form.symbol || !form.quantity || !form.price) return;
    await fetch('/api/portfolio', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        symbol: form.symbol.toUpperCase(),
        quantity: Number(form.quantity),
        price: Number(form.price),
        notes: form.notes || undefined,
      }),
    });
    setForm({ symbol: '', quantity: '', price: '', notes: '' });
    load();
  }

  async function close(p: Position) {
    const px = p.currentPrice;
    if (px == null) {
      const ans = prompt('Close price for ' + p.symbol);
      if (!ans) return;
      await fetch('/api/portfolio', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: p.id, price: Number(ans) }),
      });
    } else {
      await fetch('/api/portfolio', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: p.id, price: px }),
      });
    }
    load();
  }

  async function remove(id: number) {
    await fetch(`/api/portfolio?id=${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Portfolio</h1>
          <p className="text-[12px] text-fg-mute">Paper-trade positions with live mark-to-market.</p>
        </div>
        <label className="flex items-center gap-2 text-[12px] text-fg-dim">
          <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
          Show closed
        </label>
      </div>

      {data ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KV label="Open positions" value={data.summary.openCount} />
          <KV label="Cost basis" value={fmtCompact(data.summary.totalCostBasis)} />
          <KV label="Market value" value={fmtCompact(data.summary.totalMarketValue)} />
          <KV
            label="Unrealized P/L"
            value={
              <span className={colorForChange(data.summary.totalPl)}>
                {fmtCompact(data.summary.totalPl)} ({fmtPct((data.summary.totalPlPct ?? 0) * 100)})
              </span>
            }
          />
        </div>
      ) : null}

      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-accent-glow" /> Open new position
            </span>
          }
        />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <input className="input" placeholder="Ticker" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })} />
          <input className="input" placeholder="Quantity" type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          <input className="input" placeholder="Avg price" type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          <input className="input" placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="border-t border-border px-4 py-3">
          <button onClick={buy} className="btn-bull h-9 px-3">
            <Plus className="h-3.5 w-3.5" /> Buy
          </button>
        </div>
      </Panel>

      <Panel>
        <PanelHeader title="Positions" subtitle={loading ? 'Refreshing…' : 'Live mark-to-market'} />
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-bg-panel/95 backdrop-blur">
              <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
                <th className="px-4 py-2 text-left font-medium">Symbol</th>
                <th className="px-3 py-2 text-right font-medium">Qty</th>
                <th className="px-3 py-2 text-right font-medium">Avg Cost</th>
                <th className="px-3 py-2 text-right font-medium">Current</th>
                <th className="px-3 py-2 text-right font-medium">Cost</th>
                <th className="px-3 py-2 text-right font-medium">Value</th>
                <th className="px-3 py-2 text-right font-medium">P/L</th>
                <th className="px-3 py-2 text-right font-medium">Status</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {(data?.positions ?? []).map((p) => (
                <tr key={p.id} className="group border-t border-border/60 hover:bg-bg-hover/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/stocks/${p.symbol}`} className="font-mono text-[13px] font-semibold text-fg">{p.symbol}</Link>
                    {p.notes ? <div className="line-clamp-1 max-w-[200px] text-[11px] text-fg-mute">{p.notes}</div> : null}
                  </td>
                  <td className="stat-num px-3 py-2.5 text-right">{p.quantity}</td>
                  <td className="stat-num px-3 py-2.5 text-right">{fmtPrice(p.avgCost)}</td>
                  <td className="stat-num px-3 py-2.5 text-right">{p.currentPrice != null ? fmtPrice(p.currentPrice) : '—'}</td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{fmtCompact(p.costBasis)}</td>
                  <td className="stat-num px-3 py-2.5 text-right">{p.marketValue != null ? fmtCompact(p.marketValue) : '—'}</td>
                  <td className={`stat-num px-3 py-2.5 text-right ${colorForChange(p.pl)}`}>
                    {p.pl != null ? `${fmtCompact(p.pl)} (${fmtPct((p.plPct ?? 0) * 100)})` : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[11px] text-fg-mute">{p.closedAt ? 'Closed' : 'Open'}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {!p.closedAt ? (
                        <button onClick={() => close(p)} className="btn-bear h-7 px-2 py-1 text-[11px]">Close</button>
                      ) : null}
                      <button
                        aria-label="Remove"
                        onClick={() => remove(p.id)}
                        className="rounded p-1 text-fg-mute opacity-0 transition group-hover:opacity-100 hover:bg-bg-elev hover:text-bear"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.positions.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-fg-dim">No positions yet. Open one above.</div>
          ) : null}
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
