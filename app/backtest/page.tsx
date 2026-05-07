'use client';

import { useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtPct, colorForChange } from '@/lib/format';
import { History, Loader2, Play } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

const STRATEGIES = [
  { id: 'sma_crossover', label: '20/50 SMA Crossover' },
  { id: 'rsi_mean_reversion', label: 'RSI 30/70 Mean Reversion' },
  { id: 'breakout_20', label: '20-day Breakout' },
  { id: 'buy_and_hold', label: 'Buy & Hold' },
] as const;

const RANGES = ['1y', '2y', '5y', '10y', 'max'] as const;

export default function BacktestPage() {
  const [symbol, setSymbol] = useState('AAPL');
  const [strategy, setStrategy] = useState<(typeof STRATEGIES)[number]['id']>('sma_crossover');
  const [range, setRange] = useState<(typeof RANGES)[number]>('5y');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function run() {
    if (!symbol.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch('/api/backtest', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ symbol: symbol.toUpperCase(), strategy, range }),
      }).then((r) => r.json());
      if (res.ok) setResult(res.data);
      else alert(res.error);
    } finally {
      setLoading(false);
    }
  }

  const r = result?.result;
  const chartData =
    r?.equity?.map((p: any) => ({ date: new Date(p.date).getTime(), value: p.value })) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Backtest</h1>
        <p className="text-[12px] text-fg-mute">Test strategies on historical data. Compares to buy & hold.</p>
      </div>

      <Panel>
        <PanelHeader title={<span className="inline-flex items-center gap-2"><History className="h-4 w-4 text-info" />Setup</span>} />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Symbol</span>
            <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} className="input mt-1 px-2 py-1 text-sm" />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Strategy</span>
            <select value={strategy} onChange={(e) => setStrategy(e.target.value as any)} className="input mt-1 px-2 py-1 text-sm">
              {STRATEGIES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Range</span>
            <select value={range} onChange={(e) => setRange(e.target.value as any)} className="input mt-1 px-2 py-1 text-sm">
              {RANGES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button onClick={run} disabled={loading} className="btn-primary h-9 w-full px-3">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              {loading ? 'Running…' : 'Run backtest'}
            </button>
          </div>
        </div>
      </Panel>

      {r ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <KV label="Total return" value={<span className={colorForChange(r.totalReturnPct)}>{fmtPct(r.totalReturnPct * 100)}</span>} />
            <KV label="Buy & hold" value={<span className={colorForChange(r.buyHoldReturnPct)}>{fmtPct(r.buyHoldReturnPct * 100)}</span>} />
            <KV label="Trades" value={r.trades.length} />
            <KV label="Win rate" value={fmtPct(r.winRate * 100, 1, false)} />
            <KV label="Max DD" value={<span className="text-bear">{fmtPct(r.maxDrawdownPct * 100)}</span>} />
            <KV label="Sharpe" value={r.sharpe.toFixed(2)} />
          </div>

          <Panel>
            <PanelHeader title="Equity curve" subtitle="Strategy growth of $1" />
            <div className="h-72 px-4 pb-4 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a78bff" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#a78bff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" tickFormatter={(t) => new Date(t).toLocaleDateString('en-US', { month: 'short', year: '2-digit' })} stroke="#6e7681" tick={{ fontSize: 10 }} minTickGap={40} />
                  <YAxis domain={['auto', 'auto']} stroke="#6e7681" tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ background: '#11161d', border: '1px solid #1f2632', fontSize: 12 }}
                    labelFormatter={(t) => new Date(t as any).toLocaleDateString()}
                    formatter={(v: any) => [Number(v).toFixed(3), 'Equity']}
                  />
                  <Area type="monotone" dataKey="value" stroke="#a78bff" fill="url(#eq)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Trades" subtitle={`${r.trades.length} closed positions`} />
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-bg-panel/95 backdrop-blur">
                  <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
                    <th className="px-4 py-2 text-left font-medium">Entry</th>
                    <th className="px-3 py-2 text-right font-medium">Entry Px</th>
                    <th className="px-4 py-2 text-left font-medium">Exit</th>
                    <th className="px-3 py-2 text-right font-medium">Exit Px</th>
                    <th className="px-3 py-2 text-right font-medium">Return</th>
                  </tr>
                </thead>
                <tbody>
                  {r.trades.map((t: any, i: number) => (
                    <tr key={i} className="border-t border-border/60">
                      <td className="px-4 py-2 text-[12px] text-fg-dim">{new Date(t.entryDate).toLocaleDateString()}</td>
                      <td className="stat-num px-3 py-2 text-right text-fg">{t.entryPrice.toFixed(2)}</td>
                      <td className="px-4 py-2 text-[12px] text-fg-dim">{new Date(t.exitDate).toLocaleDateString()}</td>
                      <td className="stat-num px-3 py-2 text-right text-fg">{t.exitPrice.toFixed(2)}</td>
                      <td className={`stat-num px-3 py-2 text-right ${colorForChange(t.returnPct)}`}>{fmtPct(t.returnPct * 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : null}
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
