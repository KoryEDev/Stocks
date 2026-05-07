'use client';

import { useEffect, useMemo, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { PriceChart } from '@/components/chart/PriceChart';
import { cn } from '@/lib/utils';
import type { Candle } from '@/lib/types';

const RANGES: { label: string; range: string; interval: string }[] = [
  { label: '1D', range: '5d', interval: '5m' },
  { label: '1W', range: '5d', interval: '15m' },
  { label: '1M', range: '1mo', interval: '1d' },
  { label: '3M', range: '3mo', interval: '1d' },
  { label: '6M', range: '6mo', interval: '1d' },
  { label: '1Y', range: '1y', interval: '1d' },
  { label: '5Y', range: '5y', interval: '1wk' },
];

const OVERLAY_OPTIONS = ['SMA20', 'SMA50', 'SMA200', 'BB'] as const;

export function ChartPanel({ symbol }: { symbol: string }) {
  const [rangeIdx, setRangeIdx] = useState(5); // 1Y
  const [type, setType] = useState<'candles' | 'area'>('candles');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [indicators, setIndicators] = useState<any>(null);
  const [overlays, setOverlays] = useState<Record<string, boolean>>({
    SMA20: true,
    SMA50: true,
    SMA200: false,
    BB: false,
  });

  useEffect(() => {
    let alive = true;
    async function load() {
      const cur = RANGES[rangeIdx];
      const [hRes, iRes] = await Promise.all([
        fetch(`/api/historical?symbol=${symbol}&range=${cur.range}&interval=${cur.interval}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/indicators?symbol=${symbol}&range=${cur.range}`).then((r) => r.json()),
      ]);
      if (!alive) return;
      if (hRes.ok) setCandles(hRes.data.candles);
      if (iRes.ok) setIndicators(iRes.data);
    }
    load();
  }, [symbol, rangeIdx]);

  const overlaySeries = useMemo(() => {
    if (!indicators?.series) return [];
    const dates = indicators.series.date as string[];
    const time = (i: number) => Math.floor(new Date(dates[i]).getTime() / 1000);
    const list: any[] = [];
    if (overlays.SMA20)
      list.push(makeSeries('SMA20', dates, indicators.series.sma20, '#38bdf8', time));
    if (overlays.SMA50)
      list.push(makeSeries('SMA50', dates, indicators.series.sma50, '#a78bff', time));
    if (overlays.SMA200)
      list.push(makeSeries('SMA200', dates, indicators.series.sma200, '#f59e0b', time));
    if (overlays.BB) {
      list.push(makeSeries('BB Upper', dates, indicators.series.bbUpper, 'rgba(56,189,248,0.6)', time));
      list.push(makeSeries('BB Lower', dates, indicators.series.bbLower, 'rgba(56,189,248,0.6)', time));
    }
    return list;
  }, [indicators, overlays]);

  return (
    <Panel>
      <PanelHeader
        title="Price"
        subtitle={`Tech Score ${indicators?.score ?? '—'}/100`}
        action={
          <div className="flex items-center gap-2">
            <div className="flex overflow-hidden rounded-md border border-border">
              {RANGES.map((r, i) => (
                <button
                  key={r.label}
                  onClick={() => setRangeIdx(i)}
                  className={cn(
                    'px-2 py-1 text-[11px] font-medium',
                    i === rangeIdx ? 'bg-accent/15 text-accent-glow' : 'text-fg-dim hover:bg-bg-hover',
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="flex overflow-hidden rounded-md border border-border">
              <button
                onClick={() => setType('candles')}
                className={cn(
                  'px-2 py-1 text-[11px] font-medium',
                  type === 'candles' ? 'bg-accent/15 text-accent-glow' : 'text-fg-dim hover:bg-bg-hover',
                )}
              >
                Candles
              </button>
              <button
                onClick={() => setType('area')}
                className={cn(
                  'px-2 py-1 text-[11px] font-medium',
                  type === 'area' ? 'bg-accent/15 text-accent-glow' : 'text-fg-dim hover:bg-bg-hover',
                )}
              >
                Line
              </button>
            </div>
          </div>
        }
      />
      <div className="px-4 pb-2 pt-3">
        <div className="mb-2 flex flex-wrap gap-1">
          {OVERLAY_OPTIONS.map((o) => (
            <button
              key={o}
              onClick={() => setOverlays((s) => ({ ...s, [o]: !s[o] }))}
              className={cn(
                'rounded border px-2 py-0.5 text-[10px] font-mono',
                overlays[o]
                  ? 'border-accent/50 bg-accent/15 text-accent-glow'
                  : 'border-border bg-bg-elev text-fg-mute hover:text-fg',
              )}
            >
              {o}
            </button>
          ))}
        </div>
        <PriceChart candles={candles} overlays={overlaySeries} type={type} height={380} />
      </div>
    </Panel>
  );
}

function makeSeries(
  name: string,
  dates: string[],
  series: number[],
  color: string,
  time: (i: number) => number,
) {
  const values = series
    .map((v, i) => ({ time: time(i), value: v }))
    .filter((p) => isFinite(p.value));
  return { name, color, lineWidth: 1, values };
}
