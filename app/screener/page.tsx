'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtCompact, fmtPct, fmtPrice, colorForChange } from '@/lib/format';
import { Search, Loader2, RefreshCw } from 'lucide-react';
import type { ScreenerFilters, ScreenerRow } from '@/lib/screener';
import { ScoreBar } from '@/components/ui/RatingPill';

const DEFAULTS: ScreenerFilters = {
  minPrice: 5,
  minMarketCap: 1e9,
  minTechScore: 60,
};

export default function ScreenerPage() {
  const [filters, setFilters] = useState<ScreenerFilters>(DEFAULTS);
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<keyof ScreenerRow>('techScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  async function run() {
    setLoading(true);
    try {
      const res = await fetch('/api/screener', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(filters),
      }).then((r) => r.json());
      if (res.ok) setRows(res.data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sorted = [...rows].sort((a, b) => {
    const va = a[sortKey] as any;
    const vb = b[sortKey] as any;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (sortDir === 'desc' ? -1 : 1) * (va > vb ? 1 : va < vb ? -1 : 0);
  });

  const setF = <K extends keyof ScreenerFilters>(k: K, v: ScreenerFilters[K]) =>
    setFilters((s) => ({ ...s, [k]: v }));

  const numField = (label: string, key: keyof ScreenerFilters) => (
    <label className="block">
      <span className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</span>
      <input
        type="number"
        value={(filters[key] as number | undefined) ?? ''}
        onChange={(e) => setF(key, e.target.value === '' ? undefined : Number(e.target.value))}
        className="input mt-1 px-2 py-1 text-sm"
      />
    </label>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Screener</h1>
        <p className="text-[12px] text-fg-mute">
          Filter the universe by fundamentals, technicals, and momentum. Defaults emphasize quality &
          trend.
        </p>
      </div>

      <Panel>
        <PanelHeader title={<span className="inline-flex items-center gap-2"><Search className="h-4 w-4 text-info" />Filters</span>} />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
          {numField('Min price', 'minPrice')}
          {numField('Max price', 'maxPrice')}
          {numField('Min mkt cap', 'minMarketCap')}
          {numField('Max mkt cap', 'maxMarketCap')}
          {numField('Min P/E', 'minPE')}
          {numField('Max P/E', 'maxPE')}
          {numField('Min beta', 'minBeta')}
          {numField('Max beta', 'maxBeta')}
          {numField('Min RSI', 'minRsi')}
          {numField('Max RSI', 'maxRsi')}
          {numField('Min tech score', 'minTechScore')}
          {numField('Min div yield', 'minDividendYield')}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <div className="text-[12px] text-fg-mute">{rows.length} matches</div>
          <button onClick={run} disabled={loading} className="btn-primary h-8 px-3">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {loading ? 'Scanning…' : 'Run screen'}
          </button>
        </div>
      </Panel>

      <Panel>
        <div className="max-h-[640px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-bg-panel/95 backdrop-blur">
              <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
                <Th k="symbol" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Sym</Th>
                <Th align="right" k="price" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Price</Th>
                <Th align="right" k="changePct" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Chg %</Th>
                <Th align="right" k="marketCap" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Mkt Cap</Th>
                <Th align="right" k="trailingPE" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>P/E</Th>
                <Th align="right" k="beta" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Beta</Th>
                <Th align="right" k="rsi14" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>RSI</Th>
                <Th align="right" k="ret1m" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>1M</Th>
                <Th align="right" k="ret3m" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>3M</Th>
                <Th align="right" k="ret12m" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>1Y</Th>
                <Th align="right" k="techScore" sortKey={sortKey} sortDir={sortDir} setSort={(k, d) => { setSortKey(k); setSortDir(d); }}>Score</Th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.symbol} className="border-t border-border/60 hover:bg-bg-hover/40">
                  <td className="px-4 py-2.5">
                    <Link href={`/stocks/${r.symbol}`} className="block">
                      <div className="font-mono text-[13px] font-semibold text-fg">{r.symbol}</div>
                      <div className="line-clamp-1 max-w-[200px] text-[11px] text-fg-mute">{r.name ?? r.sector ?? ''}</div>
                    </Link>
                  </td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg">{fmtPrice(r.price)}</td>
                  <td className={`stat-num px-3 py-2.5 text-right ${colorForChange(r.changePct)}`}>{fmtPct(r.changePct)}</td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{fmtCompact(r.marketCap)}</td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{r.trailingPE != null ? r.trailingPE.toFixed(1) : '—'}</td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{r.beta != null ? r.beta.toFixed(2) : '—'}</td>
                  <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{r.rsi14 != null ? r.rsi14.toFixed(1) : '—'}</td>
                  <td className={`stat-num px-3 py-2.5 text-right ${colorForChange(r.ret1m)}`}>{r.ret1m != null ? fmtPct(r.ret1m * 100) : '—'}</td>
                  <td className={`stat-num px-3 py-2.5 text-right ${colorForChange(r.ret3m)}`}>{r.ret3m != null ? fmtPct(r.ret3m * 100) : '—'}</td>
                  <td className={`stat-num px-3 py-2.5 text-right ${colorForChange(r.ret12m)}`}>{r.ret12m != null ? fmtPct(r.ret12m * 100) : '—'}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className="stat-num text-fg">{r.techScore}</span>
                      <ScoreBar score={r.techScore} className="w-14" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sorted.length === 0 && !loading ? (
            <div className="px-4 py-10 text-center text-sm text-fg-dim">No results — loosen filters.</div>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

function Th({
  children,
  k,
  sortKey,
  sortDir,
  setSort,
  align = 'left',
}: {
  children: React.ReactNode;
  k: keyof ScreenerRow;
  sortKey: keyof ScreenerRow;
  sortDir: 'asc' | 'desc';
  setSort: (k: keyof ScreenerRow, d: 'asc' | 'desc') => void;
  align?: 'left' | 'right';
}) {
  const active = sortKey === k;
  return (
    <th className={`px-3 py-2 text-${align} font-medium`}>
      <button
        onClick={() => setSort(k, active ? (sortDir === 'desc' ? 'asc' : 'desc') : 'desc')}
        className={`uppercase tracking-widest ${active ? 'text-accent-glow' : 'text-fg-mute hover:text-fg'}`}
      >
        {children}
        {active ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
      </button>
    </th>
  );
}
