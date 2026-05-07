'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { fmtPct, fmtPrice } from '@/lib/format';
import type { Quote } from '@/lib/types';

const SYMBOLS = ['^GSPC', '^IXIC', '^DJI', '^RUT', '^VIX', 'AAPL', 'MSFT', 'NVDA', 'META', 'GOOGL', 'AMZN', 'TSLA', 'BTC-USD', 'ETH-USD'];

const LABELS: Record<string, string> = {
  '^GSPC': 'S&P 500',
  '^IXIC': 'Nasdaq',
  '^DJI': 'Dow',
  '^RUT': 'Russell',
  '^VIX': 'VIX',
};

export function TickerTape() {
  const [quotes, setQuotes] = useState<Quote[]>([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch(`/api/quotes?symbols=${SYMBOLS.join(',')}`);
        const json = await res.json();
        if (alive && json.ok) setQuotes(json.data);
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const items = quotes.length ? quotes : SYMBOLS.map((s) => ({ symbol: s }) as Quote);
  const doubled = [...items, ...items];

  return (
    <div className="relative overflow-hidden border-b border-border bg-bg-panel/40 py-1.5">
      <div className="ticker-tape flex gap-6 whitespace-nowrap will-change-transform">
        {doubled.map((q, i) => (
          <div key={`${q.symbol}-${i}`} className="flex items-center gap-2 px-2 text-[12px]">
            <span className="font-mono font-semibold text-fg">{LABELS[q.symbol] ?? q.symbol}</span>
            <span className="stat-num text-fg-dim">{q.price != null ? fmtPrice(q.price) : '—'}</span>
            <span
              className={cn(
                'stat-num',
                (q.changePct ?? 0) > 0 ? 'text-bull' : (q.changePct ?? 0) < 0 ? 'text-bear' : 'text-fg-mute',
              )}
            >
              {q.changePct != null ? fmtPct(q.changePct) : ''}
            </span>
          </div>
        ))}
      </div>
      <style jsx>{`
        .ticker-tape {
          animation: tape 60s linear infinite;
        }
        .ticker-tape:hover {
          animation-play-state: paused;
        }
        @keyframes tape {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>
    </div>
  );
}
