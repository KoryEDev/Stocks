'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtCompact, fmtPct, fmtPrice, colorForChange } from '@/lib/format';
import { Search, Loader2, RefreshCw, Sparkles, Zap } from 'lucide-react';
import type { ScreenerFilters, ScreenerRow } from '@/lib/screener';
import { ScoreBar } from '@/components/ui/RatingPill';

const DEFAULTS: ScreenerFilters = {
  minPrice: 5,
  minMarketCap: 1e9,
  minTechScore: 60,
};

type Preset = { id: string; label: string; tagline: string; filters: ScreenerFilters };

const PRESETS: Preset[] = [
  {
    id: 'momentum',
    label: 'Momentum Leaders',
    tagline: 'Strong uptrends with healthy RSI',
    filters: { minPrice: 5, minMarketCap: 2e9, minTechScore: 70, minRsi: 55, maxRsi: 75, min1mReturn: 0.05 },
  },
  {
    id: 'oversold_quality',
    label: 'Oversold Bounce',
    tagline: 'Quality names just got hit',
    filters: { minPrice: 5, minMarketCap: 5e9, maxRsi: 35, minTechScore: 45 },
  },
  {
    id: 'value',
    label: 'Cheap Blue Chips',
    tagline: 'Low P/E + large cap',
    filters: { minPrice: 10, minMarketCap: 2e10, minPE: 0, maxPE: 18 },
  },
  {
    id: 'dividend',
    label: 'Dividend Income',
    tagline: 'Steady yield, large cap',
    filters: { minPrice: 10, minMarketCap: 1e10, minDividendYield: 0.025, maxBeta: 1.1 },
  },
  {
    id: 'low_vol',
    label: 'Low Volatility',
    tagline: 'Defensive names with low beta',
    filters: { minMarketCap: 1e10, maxBeta: 0.85, minDividendYield: 0.015 },
  },
  {
    id: 'breakout',
    label: 'Near 52w High',
    tagline: 'Trending strong',
    filters: { minPrice: 5, minMarketCap: 1e9, minTechScore: 75, minRsi: 55 },
  },
  {
    id: 'small_growth',
    label: 'Small-Cap Growth',
    tagline: 'Smaller names with momentum',
    filters: { minPrice: 5, minMarketCap: 3e8, maxMarketCap: 5e9, minTechScore: 60, min1mReturn: 0.02 },
  },
  {
    id: 'reset',
    label: 'Reset',
    tagline: 'Clear all filters',
    filters: {},
  },
];

export default function ScreenerPage() {
  const [filters, setFilters] = useState<ScreenerFilters>(DEFAULTS);
  const [rows, setRows] = useState<ScreenerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortKey, setSortKey] = useState<keyof ScreenerRow>('techScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [askText, setAskText] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult] = useState<any>(null);

  async function run(filtersOverride?: ScreenerFilters) {
    setLoading(true);
    setAskResult(null);
    try {
      const res = await fetch('/api/screener', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(filtersOverride ?? filters),
      }).then((r) => r.json());
      if (res.ok) setRows(res.data);
    } finally {
      setLoading(false);
    }
  }

  async function ask() {
    if (!askText.trim()) return;
    setAskLoading(true);
    setAskResult(null);
    try {
      const res = await fetch('/api/screener/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: askText }),
      }).then((r) => r.json());
      if (res.ok) {
        setAskResult(res.data);
        if (res.data.mode === 'filters' && res.data.filters) {
          setFilters(res.data.filters);
          if (Array.isArray(res.data.result)) setRows(res.data.result);
        }
      } else {
        setAskResult({ error: res.error });
      }
    } finally {
      setAskLoading(false);
    }
  }

  function applyPreset(p: Preset) {
    setFilters(p.filters);
    run(p.filters);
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
          Tap a preset, ask the AI in plain English, or fine-tune the filters yourself. The detail is
          there if you want it — you don&apos;t have to touch it.
        </p>
      </div>

      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-glow" /> Ask the AI Screener
            </span>
          }
          subtitle="Describe what you want — Claude turns it into filters or a strategy."
        />
        <div className="space-y-3 p-4">
          <div className="flex gap-2">
            <input
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask()}
              placeholder="e.g. find me cheap profitable mid-caps starting to break out"
              className="input flex-1"
            />
            <button onClick={ask} disabled={askLoading || !askText.trim()} className="btn-primary px-4">
              {askLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Ask
            </button>
          </div>
          {askResult ? (
            <div className="rounded-md border border-border bg-bg-elev/30 p-3 text-[12px]">
              <div className="text-[11px] uppercase tracking-widest text-fg-mute">
                {askResult.error
                  ? 'Error'
                  : askResult.mode === 'strategy'
                    ? `Strategy: ${askResult.strategyId}`
                    : 'Custom filters applied'}
              </div>
              {askResult.error ? (
                <div className="text-bear">{askResult.error}</div>
              ) : (
                <p className="mt-1 text-fg-dim">{askResult.explanation}</p>
              )}
              {askResult.mode === 'strategy' ? (
                <ul className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {(askResult.result?.hits ?? []).slice(0, 12).map((h: any) => (
                    <li key={h.symbol} className="flex items-center justify-between rounded border border-border/60 bg-bg-panel/60 px-2 py-1">
                      <Link href={`/stocks/${h.symbol}`} className="font-mono text-[12px] font-semibold text-fg hover:text-accent-glow">
                        {h.symbol}
                      </Link>
                      <span className="stat-num text-[11px] text-fg-dim">{h.score}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </Panel>

      <div>
        <div className="mb-2 flex items-center gap-2 text-[11px] text-fg-mute">
          <Zap className="h-3.5 w-3.5" /> Quick presets
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => applyPreset(p)}
              className="group panel-hover flex flex-col items-start rounded-lg border border-border bg-bg-elev/40 px-3 py-2 text-left transition"
            >
              <span className="text-[12px] font-semibold text-fg group-hover:text-accent-glow">
                {p.label}
              </span>
              <span className="text-[10px] text-fg-mute">{p.tagline}</span>
            </button>
          ))}
        </div>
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
          <button onClick={() => run()} disabled={loading} className="btn-primary h-8 px-3">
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
