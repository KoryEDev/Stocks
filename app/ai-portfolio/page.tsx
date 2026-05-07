'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import {
  Bot,
  Loader2,
  Play,
  RotateCcw,
  Settings,
  TrendingUp,
  TrendingDown,
  Activity,
} from 'lucide-react';
import { fmtCompact, fmtDateTime, fmtPct, fmtPrice, colorForChange } from '@/lib/format';
import { cn } from '@/lib/utils';

type State = {
  account: {
    cash: number;
    baseCapital: number;
    maxPositions: number;
    createdAt: string;
    lastRunAt: string | null;
  };
  positions: any[];
  summary: {
    openCount: number;
    totalCostBasis: number;
    totalMarketValue: number;
    cash: number;
    equity: number;
    totalReturnPct: number;
    realizedPl: number;
    unrealizedPl: number;
  };
  recentActions: any[];
  running: boolean;
};

export default function AIPortfolioPage() {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [base, setBase] = useState(100000);
  const [maxPos, setMaxPos] = useState(12);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/ai-portfolio').then((r) => r.json());
      if (res.ok) {
        setState(res.data);
        setBase(res.data.account.baseCapital);
        setMaxPos(res.data.account.maxPositions);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  async function rebalance() {
    setRunning(true);
    try {
      await fetch('/api/ai-portfolio/rebalance', { method: 'POST' });
    } finally {
      setRunning(false);
      load();
    }
  }

  async function reset() {
    if (!confirm(`Reset AI portfolio to $${base.toLocaleString()} and clear all positions?`)) return;
    await fetch('/api/ai-portfolio/admin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'reset', baseCapital: base, maxPositions: maxPos }),
    });
    load();
  }

  async function configure() {
    await fetch('/api/ai-portfolio/admin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'configure', baseCapital: base, maxPositions: maxPos }),
    });
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-fg">
            <Bot className="h-5 w-5 text-accent-glow" /> AI Portfolio
          </h1>
          <p className="max-w-2xl text-[12px] text-fg-mute">
            An autonomous paper-trading account run by the same hedge-fund-style strategies as the
            Strategies page. The AI buys what it thinks is attractive across value, quality,
            momentum, and special-situation setups, and sells on stop-loss, target, trailing stop,
            or broken thesis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setAdminOpen((s) => !s)} className="btn h-9 px-3">
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
          <button onClick={rebalance} disabled={running || state?.running} className="btn-primary h-9 px-3">
            {running || state?.running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {state?.running ? 'Working…' : running ? 'Rebalancing…' : 'Rebalance now'}
          </button>
        </div>
      </div>

      {adminOpen ? (
        <Panel>
          <PanelHeader title="Admin" subtitle="Configure base capital & position cap. Reset wipes all positions." />
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] uppercase tracking-widest text-fg-mute">Base capital ($)</span>
              <input
                type="number"
                className="input mt-1"
                value={base}
                onChange={(e) => setBase(Number(e.target.value))}
              />
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-widest text-fg-mute">Max positions</span>
              <input
                type="number"
                className="input mt-1"
                value={maxPos}
                onChange={(e) => setMaxPos(Number(e.target.value))}
              />
            </label>
            <div className="flex items-end">
              <button onClick={configure} className="btn h-9 w-full">Save settings</button>
            </div>
            <div className="flex items-end">
              <button onClick={reset} className="btn-bear h-9 w-full">
                <RotateCcw className="h-3.5 w-3.5" /> Reset portfolio
              </button>
            </div>
          </div>
        </Panel>
      ) : null}

      {state ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KV
            label="Equity"
            value={fmtCompact(state.summary.equity)}
            sub={
              <span className={colorForChange(state.summary.totalReturnPct)}>
                {fmtPct(state.summary.totalReturnPct * 100)} since start
              </span>
            }
          />
          <KV label="Cash" value={fmtCompact(state.summary.cash)} sub={`${fmtPct((state.summary.cash / state.summary.equity) * 100, 0)} of equity`} />
          <KV
            label="Unrealized P/L"
            value={<span className={colorForChange(state.summary.unrealizedPl)}>{fmtCompact(state.summary.unrealizedPl)}</span>}
            sub={`${state.summary.openCount} open positions`}
          />
          <KV
            label="Realized P/L"
            value={<span className={colorForChange(state.summary.realizedPl)}>{fmtCompact(state.summary.realizedPl)}</span>}
            sub={state.account.lastRunAt ? `Last run ${fmtDateTime(state.account.lastRunAt)}` : 'No runs yet'}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Activity className="h-4 w-4 text-info" /> Open Positions
              </span>
            }
            subtitle="Mark-to-market. Click any row for the stock page."
          />
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-bg-panel/95 backdrop-blur">
                <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
                  <th className="px-4 py-2 text-left font-medium">Symbol</th>
                  <th className="px-3 py-2 text-right font-medium">Qty</th>
                  <th className="px-3 py-2 text-right font-medium">Cost</th>
                  <th className="px-3 py-2 text-right font-medium">Now</th>
                  <th className="px-3 py-2 text-right font-medium">P/L</th>
                  <th className="px-3 py-2 text-right font-medium">Days</th>
                  <th className="px-3 py-2 text-right font-medium">Stop / PT</th>
                  <th className="px-3 py-2 text-left font-medium">Strategy</th>
                </tr>
              </thead>
              <tbody>
                {(state?.positions ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-border/60 hover:bg-bg-hover/40">
                    <td className="px-4 py-2.5">
                      <Link href={`/stocks/${p.symbol}`} className="font-mono text-[13px] font-semibold text-fg">
                        {p.symbol}
                      </Link>
                      {p.thesis ? <div className="line-clamp-1 max-w-[260px] text-[11px] text-fg-mute">{p.thesis}</div> : null}
                    </td>
                    <td className="stat-num px-3 py-2.5 text-right">{p.quantity}</td>
                    <td className="stat-num px-3 py-2.5 text-right">{fmtPrice(p.avgCost)}</td>
                    <td className="stat-num px-3 py-2.5 text-right">{p.currentPrice != null ? fmtPrice(p.currentPrice) : '—'}</td>
                    <td className={cn('stat-num px-3 py-2.5 text-right', colorForChange(p.pl))}>
                      {p.pl != null ? `${fmtCompact(p.pl)} (${fmtPct((p.plPct ?? 0) * 100)})` : '—'}
                    </td>
                    <td className="stat-num px-3 py-2.5 text-right text-fg-dim">{p.daysHeld}</td>
                    <td className="stat-num px-3 py-2.5 text-right text-fg-dim">
                      {p.stopLoss ? fmtPrice(p.stopLoss) : '—'} / {p.priceTarget ? fmtPrice(p.priceTarget) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-fg-mute">{p.strategyId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {state && state.positions.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-fg-dim">
                No positions yet. Click <span className="text-fg">Rebalance now</span> to let the AI deploy capital.
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Activity"
            subtitle="Every buy, sell, and decision the AI made"
          />
          <div className="max-h-[640px] overflow-auto">
            <ul className="divide-y divide-border/60">
              {(state?.recentActions ?? []).map((a) => (
                <li key={a.id} className="px-4 py-2.5 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <ActionBadge kind={a.kind} />
                      {a.symbol ? (
                        <Link href={`/stocks/${a.symbol}`} className="font-mono font-semibold text-fg">
                          {a.symbol}
                        </Link>
                      ) : null}
                      {a.quantity != null ? (
                        <span className="stat-num text-fg-dim">
                          {a.quantity} @ {fmtPrice(a.price)}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[10px] text-fg-mute">{fmtDateTime(a.ts)}</span>
                  </div>
                  {a.reason ? <div className="mt-1 line-clamp-2 text-fg-dim">{a.reason}</div> : null}
                  {a.pl != null ? (
                    <div className={cn('mt-0.5 stat-num text-[11px]', colorForChange(a.pl))}>
                      P/L {fmtCompact(a.pl)}
                    </div>
                  ) : null}
                </li>
              ))}
              {(!state || state.recentActions.length === 0) && (
                <li className="px-4 py-12 text-center text-sm text-fg-dim">No activity yet.</li>
              )}
            </ul>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function ActionBadge({ kind }: { kind: string }) {
  const map: Record<string, string> = {
    BUY: 'border-bull/40 bg-bull/15 text-bull',
    SELL: 'border-bear/40 bg-bear/15 text-bear',
    SKIP: 'border-border bg-bg-elev text-fg-mute',
    ERROR: 'border-bear/40 bg-bear/15 text-bear',
    RUN_START: 'border-info/40 bg-info/10 text-info',
    RUN_END: 'border-info/40 bg-info/10 text-info',
  };
  const Icon = kind === 'BUY' ? TrendingUp : kind === 'SELL' ? TrendingDown : Activity;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wider', map[kind] ?? map.SKIP)}>
      <Icon className="h-3 w-3" /> {kind.replace('_', ' ')}
    </span>
  );
}

function KV({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="panel px-4 py-3">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="stat-num mt-1 text-xl font-semibold text-fg">{value as any}</div>
      {sub ? <div className="text-[11px] text-fg-mute">{sub}</div> : null}
    </div>
  );
}
