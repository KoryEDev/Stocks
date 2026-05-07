'use client';

import { useEffect, useRef } from 'react';
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  ColorType,
  CrosshairMode,
} from 'lightweight-charts';
import type { Candle } from '@/lib/types';

type Series = {
  name: string;
  values: { time: number; value: number }[];
  color: string;
  lineWidth?: number;
};

export function PriceChart({
  candles,
  overlays,
  height = 340,
  type = 'candles',
}: {
  candles: Candle[];
  overlays?: Series[];
  height?: number;
  type?: 'candles' | 'area';
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<any> | null>(null);
  const overlayRefs = useRef<Map<string, ISeriesApi<any>>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#8b949e',
        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
      },
      rightPriceScale: { borderColor: '#1f2632', textColor: '#8b949e' },
      timeScale: { borderColor: '#1f2632', timeVisible: true, secondsVisible: false },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.03)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      localization: { priceFormatter: (p: number) => p.toFixed(2) },
    });
    chartRef.current = chart;

    const series =
      type === 'candles'
        ? chart.addCandlestickSeries({
            upColor: '#22c55e',
            downColor: '#ef4444',
            wickUpColor: '#22c55e',
            wickDownColor: '#ef4444',
            borderVisible: false,
          })
        : chart.addAreaSeries({
            lineColor: '#a78bff',
            topColor: 'rgba(124,92,255,0.35)',
            bottomColor: 'rgba(124,92,255,0)',
            lineWidth: 2,
          });
    seriesRef.current = series;

    return () => {
      overlayRefs.current.clear();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [type]);

  useEffect(() => {
    if (!chartRef.current || !seriesRef.current || !candles.length) return;
    const data = candles.map((c) => ({
      time: Math.floor(new Date(c.date).getTime() / 1000) as any,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      value: c.close,
    }));
    seriesRef.current.setData(data as any);
    chartRef.current.timeScale().fitContent();
  }, [candles]);

  useEffect(() => {
    if (!chartRef.current) return;
    const chart = chartRef.current;
    const have = overlayRefs.current;
    // Remove series no longer present.
    for (const [name, s] of have) {
      if (!overlays?.find((o) => o.name === name)) {
        chart.removeSeries(s);
        have.delete(name);
      }
    }
    for (const o of overlays ?? []) {
      let s = have.get(o.name);
      if (!s) {
        s = chart.addLineSeries({ color: o.color, lineWidth: (o.lineWidth ?? 1) as any, priceLineVisible: false, lastValueVisible: false });
        have.set(o.name, s);
      }
      s.applyOptions({ color: o.color });
      s.setData(o.values.map((v) => ({ time: v.time as any, value: v.value })));
    }
  }, [overlays]);

  return <div ref={containerRef} style={{ height }} className="rounded-md" />;
}
