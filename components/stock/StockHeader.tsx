'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtCompact, fmtPct, fmtPrice, colorForChange, fmtVolume } from '@/lib/format';
import type { Quote } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Star, StarOff, Loader2 } from 'lucide-react';

export function StockHeader({ symbol }: { symbol: string }) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [watchlisted, setWatchlisted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const prevPrice = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const [qRes, wRes] = await Promise.all([
        fetch(`/api/quote?symbol=${symbol}`).then((r) => r.json()),
        fetch('/api/watchlist').then((r) => r.json()),
      ]);
      if (!alive) return;
      if (qRes.ok) {
        const next: Quote = qRes.data;
        if (prevPrice.current != null && next.price != null) {
          if (next.price > prevPrice.current) setFlash('up');
          else if (next.price < prevPrice.current) setFlash('down');
        }
        prevPrice.current = next.price ?? prevPrice.current;
        setQuote(next);
        setTimeout(() => setFlash(null), 900);
      }
      if (wRes.ok) {
        setWatchlisted(!!wRes.data.find((w: any) => w.symbol === symbol));
      }
    }
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [symbol]);

  async function toggleWatch() {
    setBusy(true);
    if (watchlisted) {
      await fetch(`/api/watchlist?symbol=${symbol}`, { method: 'DELETE' });
      setWatchlisted(false);
    } else {
      await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ symbol }),
      });
      setWatchlisted(true);
    }
    setBusy(false);
  }

  if (!quote) {
    return (
      <div className="panel flex items-center gap-3 px-5 py-4">
        <Loader2 className="h-4 w-4 animate-spin text-fg-mute" />
        <span className="text-sm text-fg-dim">Loading {symbol}…</span>
      </div>
    );
  }

  return (
    <div className="panel relative overflow-hidden">
      <div className="absolute inset-0 grid-bg opacity-30" />
      <div className="relative flex flex-wrap items-end justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-semibold tracking-tight text-fg">{symbol}</span>
            <span className="chip">{quote.exchange ?? 'EXCH'}</span>
            {quote.currency ? <span className="chip">{quote.currency}</span> : null}
            {quote.marketState ? <span className="chip">{quote.marketState}</span> : null}
          </div>
          <div className="mt-0.5 line-clamp-1 text-sm text-fg-dim">
            {quote.longName ?? quote.shortName}
          </div>
        </div>

        <div className={cn('flex items-baseline gap-3 transition', flash === 'up' && 'animate-flashGreen', flash === 'down' && 'animate-flashRed')}>
          <div className={cn('stat-num text-3xl font-semibold tracking-tight', (quote.changePct ?? 0) > 0 ? 'ticker-glow-bull' : 'ticker-glow-bear', 'text-fg')}>
            {fmtPrice(quote.price)}
          </div>
          <div className={cn('stat-num text-sm font-medium', colorForChange(quote.changePct))}>
            {quote.change != null ? `${quote.change > 0 ? '+' : ''}${quote.change.toFixed(2)}` : '—'}
            <span className="ml-1">({fmtPct(quote.changePct)})</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={toggleWatch} disabled={busy} className="btn h-9">
            {watchlisted ? <StarOff className="h-4 w-4 text-warn" /> : <Star className="h-4 w-4 text-warn" />}
            {watchlisted ? 'Watching' : 'Watch'}
          </button>
        </div>
      </div>

      <div className="relative grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border px-5 py-3 text-[12px] sm:grid-cols-3 md:grid-cols-6">
        <Stat label="Open" value={fmtPrice(quote.open)} />
        <Stat label="Prev Close" value={fmtPrice(quote.prevClose)} />
        <Stat label="Day Range" value={`${fmtPrice(quote.dayLow)} – ${fmtPrice(quote.dayHigh)}`} />
        <Stat label="52W Range" value={`${fmtPrice(quote.fiftyTwoWeekLow)} – ${fmtPrice(quote.fiftyTwoWeekHigh)}`} />
        <Stat label="Volume" value={fmtVolume(quote.volume)} />
        <Stat label="Avg Vol" value={fmtVolume(quote.avgVolume)} />
        <Stat label="Mkt Cap" value={fmtCompact(quote.marketCap)} />
        <Stat label="P/E" value={quote.trailingPE != null ? quote.trailingPE.toFixed(2) : '—'} />
        <Stat label="EPS" value={quote.trailingEps != null ? quote.trailingEps.toFixed(2) : '—'} />
        <Stat label="Beta" value={quote.beta != null ? quote.beta.toFixed(2) : '—'} />
        <Stat label="Div Yld" value={quote.dividendYield != null ? `${(quote.dividendYield * 100).toFixed(2)}%` : '—'} />
        <Stat label="Sector" value={quote.sector ?? '—'} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="stat-num truncate text-sm text-fg">{value}</div>
    </div>
  );
}

