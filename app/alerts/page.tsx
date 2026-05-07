'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { Bell, Plus, X, RefreshCw, Loader2 } from 'lucide-react';
import { fmtDateTime } from '@/lib/format';
import type { Alert } from '@/lib/types';

const KIND_LABELS: Record<Alert['kind'], string> = {
  PRICE_ABOVE: 'Price ≥',
  PRICE_BELOW: 'Price ≤',
  PCT_CHANGE: '|% chg| ≥',
  RSI_ABOVE: 'RSI ≥',
  RSI_BELOW: 'RSI ≤',
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [form, setForm] = useState({ symbol: '', kind: 'PRICE_ABOVE' as Alert['kind'], threshold: '' });
  const [checking, setChecking] = useState(false);
  const [recent, setRecent] = useState<any[]>([]);

  async function load() {
    const res = await fetch('/api/alerts').then((r) => r.json());
    if (res.ok) setAlerts(res.data);
  }
  useEffect(() => {
    load();
  }, []);

  async function create() {
    if (!form.symbol || !form.threshold) return;
    await fetch('/api/alerts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ symbol: form.symbol.toUpperCase(), kind: form.kind, threshold: Number(form.threshold) }),
    });
    setForm({ symbol: '', kind: 'PRICE_ABOVE', threshold: '' });
    load();
  }
  async function remove(id: number) {
    await fetch(`/api/alerts?id=${id}`, { method: 'DELETE' });
    load();
  }
  async function toggle(id: number, active: boolean) {
    await fetch('/api/alerts', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, active }),
    });
    load();
  }
  async function check() {
    setChecking(true);
    try {
      const res = await fetch('/api/alerts/check', { method: 'POST' }).then((r) => r.json());
      if (res.ok) setRecent(res.data.triggered ?? []);
      load();
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Alerts</h1>
          <p className="text-[12px] text-fg-mute">Price, % change, and RSI alerts. Click <span className="text-fg">Check now</span> to evaluate.</p>
        </div>
        <button onClick={check} disabled={checking} className="btn-primary h-9 px-3">
          {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Check now
        </button>
      </div>

      <Panel>
        <PanelHeader title={<span className="inline-flex items-center gap-2"><Bell className="h-4 w-4 text-warn" />Create alert</span>} />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Ticker</span>
            <input value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })} className="input mt-1 px-2 py-1 text-sm" />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Condition</span>
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as any })} className="input mt-1 px-2 py-1 text-sm">
              {Object.entries(KIND_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-widest text-fg-mute">Threshold</span>
            <input type="number" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} className="input mt-1 px-2 py-1 text-sm" />
          </label>
          <div className="flex items-end">
            <button onClick={create} className="btn-primary h-9 w-full px-3"><Plus className="h-3.5 w-3.5" />Create</button>
          </div>
        </div>
      </Panel>

      {recent.length > 0 ? (
        <Panel>
          <PanelHeader title="Just triggered" subtitle="Most recent check" />
          <ul className="divide-y divide-border/60">
            {recent.map((t, i) => (
              <li key={i} className="flex items-center justify-between px-4 py-2 text-sm">
                <span><span className="font-mono">{t.symbol}</span> · {KIND_LABELS[t.kind as Alert['kind']]} {t.threshold}</span>
                <span className="stat-num text-fg-dim">current: {t.current?.toFixed?.(2) ?? '—'}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader title="All alerts" subtitle={`${alerts.length} configured`} />
        <table className="w-full text-sm">
          <thead className="bg-bg-panel/95">
            <tr className="text-[10px] uppercase tracking-widest text-fg-mute">
              <th className="px-4 py-2 text-left font-medium">Symbol</th>
              <th className="px-3 py-2 text-left font-medium">Condition</th>
              <th className="px-3 py-2 text-right font-medium">Threshold</th>
              <th className="px-3 py-2 text-right font-medium">Status</th>
              <th className="px-3 py-2 text-right font-medium">Created</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a) => (
              <tr key={a.id} className="group border-t border-border/60">
                <td className="px-4 py-2.5">
                  <Link href={`/stocks/${a.symbol}`} className="font-mono text-[13px] font-semibold text-fg">{a.symbol}</Link>
                </td>
                <td className="px-3 py-2.5 text-fg-dim">{KIND_LABELS[a.kind]}</td>
                <td className="stat-num px-3 py-2.5 text-right">{a.threshold}</td>
                <td className="px-3 py-2.5 text-right">
                  <button
                    onClick={() => toggle(a.id, !a.active)}
                    className={a.active ? 'btn-bull h-7 px-2 py-1 text-[11px]' : 'btn h-7 px-2 py-1 text-[11px]'}
                  >
                    {a.active ? 'Active' : 'Paused'}
                  </button>
                </td>
                <td className="px-3 py-2.5 text-right text-[11px] text-fg-mute">{fmtDateTime(a.createdAt)}</td>
                <td className="px-3 py-2.5 text-right">
                  <button
                    aria-label="Remove"
                    onClick={() => remove(a.id)}
                    className="rounded p-1 text-fg-mute opacity-0 transition group-hover:opacity-100 hover:bg-bg-elev hover:text-bear"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {alerts.length === 0 ? <div className="px-4 py-10 text-center text-sm text-fg-dim">No alerts yet.</div> : null}
      </Panel>
    </div>
  );
}
