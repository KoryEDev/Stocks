'use client';

import { useEffect, useMemo, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { Loader2, Sparkles, Filter } from 'lucide-react';
import { StrategyCard, type StrategyListing } from '@/components/strategies/StrategyCard';

const CATEGORIES: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'value', label: 'Value' },
  { id: 'quality', label: 'Quality' },
  { id: 'growth', label: 'Growth' },
  { id: 'momentum', label: 'Momentum' },
  { id: 'mean_reversion', label: 'Mean Reversion' },
  { id: 'income', label: 'Income' },
  { id: 'special', label: 'Special' },
];

const SUGGESTIONS = [
  'Find me cheap profitable mid-caps with strong momentum',
  'Quality compounders growing 15% a year',
  'Oversold dividend stocks with safe payouts',
  '52-week breakouts on heavy volume',
  'Aggressive growth with revenue acceleration',
  'Cheap stocks an acquirer might buy',
];

export default function StrategiesPage() {
  const [strategies, setStrategies] = useState<StrategyListing[]>([]);
  const [cat, setCat] = useState('all');
  const [askText, setAskText] = useState('');
  const [askResult, setAskResult] = useState<any>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    fetch('/api/strategies')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setStrategies(j.data.strategies);
      });
  }, []);

  const filtered = useMemo(
    () => (cat === 'all' ? strategies : strategies.filter((s) => s.category === cat)),
    [strategies, cat],
  );

  async function ask(query?: string) {
    const q = (query ?? askText).trim();
    if (!q) return;
    setAsking(true);
    setAskResult(null);
    try {
      const res = await fetch('/api/screener/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: q }),
      }).then((r) => r.json());
      if (res.ok) setAskResult(res.data);
      else setAskResult({ error: res.error });
    } catch (e: any) {
      setAskResult({ error: e?.message ?? 'Failed' });
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Hedge-Fund Strategies</h1>
        <p className="text-[12px] text-fg-mute">
          One-click screens used by professional funds. Tap a card or describe what you want in plain
          English.
        </p>
      </div>

      <Panel>
        <PanelHeader
          title={
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-glow" /> Ask the AI Screener
            </span>
          }
          subtitle="Describe what you want in plain English — Claude picks the right strategy or filters."
        />
        <div className="space-y-3 p-4">
          <div className="flex gap-2">
            <input
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask()}
              placeholder="e.g. find me oversold blue-chips with safe dividends"
              className="input flex-1"
            />
            <button onClick={() => ask()} disabled={asking || !askText.trim()} className="btn-primary px-4">
              {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Ask
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setAskText(s);
                  ask(s);
                }}
                className="rounded-full border border-border bg-bg-elev/60 px-2.5 py-1 text-[11px] text-fg-dim hover:border-accent/40 hover:text-fg"
              >
                {s}
              </button>
            ))}
          </div>

          {askResult ? (
            <AIScreenerResult result={askResult} />
          ) : null}
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-3.5 w-3.5 text-fg-mute" />
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={
              'rounded-full px-3 py-1 text-[11px] font-medium transition ' +
              (cat === c.id
                ? 'border border-accent/40 bg-accent/15 text-accent-glow'
                : 'border border-border bg-bg-elev/60 text-fg-dim hover:text-fg')
            }
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((s) => (
          <StrategyCard key={s.id} strat={s} />
        ))}
      </div>
    </div>
  );
}

function AIScreenerResult({ result }: { result: any }) {
  if (result.error) {
    return <div className="rounded-md border border-bear/30 bg-bear/10 px-3 py-2 text-[12px] text-bear">{result.error}</div>;
  }
  const explanation = result.explanation;
  const hits =
    result.mode === 'strategy'
      ? result.result?.hits ?? []
      : result.result ?? [];
  return (
    <div className="rounded-md border border-border bg-bg-elev/30 p-3">
      <div className="mb-2 text-[11px] uppercase tracking-widest text-fg-mute">
        {result.mode === 'strategy' ? `Strategy: ${result.strategyId}` : 'Custom filters'}
      </div>
      {explanation ? <p className="mb-2 text-[12px] text-fg-dim">{explanation}</p> : null}
      {hits.length === 0 ? (
        <div className="text-[12px] text-fg-mute">No matches.</div>
      ) : (
        <ul className="grid grid-cols-1 gap-1 text-[12px] sm:grid-cols-2">
          {hits.slice(0, 12).map((h: any) => (
            <li key={h.symbol} className="flex items-center justify-between rounded border border-border/60 bg-bg-panel/60 px-2 py-1">
              <a href={`/stocks/${h.symbol}`} className="font-mono text-[12px] font-semibold text-fg hover:text-accent-glow">
                {h.symbol}
              </a>
              <span className="line-clamp-1 ml-2 max-w-[180px] text-[11px] text-fg-mute">{h.name}</span>
              {h.score != null ? <span className="stat-num ml-2 text-[11px] text-fg">{h.score}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
