'use client';

import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { ScoreBar } from '@/components/ui/RatingPill';
import { CheckCircle2, XCircle, Activity } from 'lucide-react';

export function IndicatorsPanel({ symbol }: { symbol: string }) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/indicators?symbol=${symbol}&range=1y`)
      .then((r) => r.json())
      .then((j) => {
        if (alive && j.ok) setData(j.data);
      });
    return () => {
      alive = false;
    };
  }, [symbol]);

  if (!data) return null;

  const series = data.series;
  const last = (a: number[]) => a[a.length - 1];

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Activity className="h-4 w-4 text-info" /> Technicals
          </span>
        }
        subtitle="14D RSI · MACD · Moving Averages"
        action={
          <span className="stat-num text-[11px] text-fg-mute">
            Score {data.score}/100
          </span>
        }
      />
      <div className="space-y-3 p-4">
        <ScoreBar score={data.score} />

        <div className="grid grid-cols-2 gap-3 text-[12px]">
          <Metric
            label="RSI (14)"
            value={isFinite(last(series.rsi14)) ? last(series.rsi14).toFixed(1) : '—'}
            tone={
              isFinite(last(series.rsi14))
                ? last(series.rsi14) > 70
                  ? 'overbought'
                  : last(series.rsi14) < 30
                  ? 'oversold'
                  : 'neutral'
                : 'neutral'
            }
          />
          <Metric
            label="MACD"
            value={isFinite(last(series.macd)) ? last(series.macd).toFixed(2) : '—'}
            tone={isFinite(last(series.macd)) && last(series.macd) > last(series.macdSignal) ? 'bull' : 'bear'}
          />
          <Metric label="SMA 20" value={isFinite(last(series.sma20)) ? last(series.sma20).toFixed(2) : '—'} />
          <Metric label="SMA 50" value={isFinite(last(series.sma50)) ? last(series.sma50).toFixed(2) : '—'} />
          <Metric label="SMA 200" value={isFinite(last(series.sma200)) ? last(series.sma200).toFixed(2) : '—'} />
          <Metric label="BB Upper" value={isFinite(last(series.bbUpper)) ? last(series.bbUpper).toFixed(2) : '—'} />
        </div>

        <div className="space-y-1 border-t border-border/60 pt-3">
          {data.signals.map((s: { label: string; bullish: boolean }, i: number) => (
            <div key={i} className="flex items-start gap-2 text-[12px]">
              {s.bullish ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bull" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bear" />
              )}
              <span className={s.bullish ? 'text-fg' : 'text-fg-dim'}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function Metric({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'bull' | 'bear' | 'neutral' | 'overbought' | 'oversold';
}) {
  const cls =
    tone === 'bull'
      ? 'text-bull'
      : tone === 'bear'
      ? 'text-bear'
      : tone === 'overbought'
      ? 'text-warn'
      : tone === 'oversold'
      ? 'text-info'
      : 'text-fg';
  return (
    <div className="rounded-md border border-border bg-bg-elev/40 px-2.5 py-1.5">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className={`stat-num text-sm font-medium ${cls}`}>{value}</div>
    </div>
  );
}
