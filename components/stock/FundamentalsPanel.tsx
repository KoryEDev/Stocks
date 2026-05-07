'use client';

import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtCompact } from '@/lib/format';
import { LineChart, Building2 } from 'lucide-react';

export function FundamentalsPanel({ symbol }: { symbol: string }) {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/summary?symbol=${symbol}`)
      .then((r) => r.json())
      .then((j) => {
        if (alive && j.ok) setData(j.data);
      });
    return () => {
      alive = false;
    };
  }, [symbol]);

  if (!data) return null;
  const fin = data.financialData ?? {};
  const ks = data.defaultKeyStatistics ?? {};
  const profile = data.assetProfile ?? {};
  const sd = data.summaryDetail ?? {};

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <LineChart className="h-4 w-4 text-info" /> Fundamentals
          </span>
        }
        subtitle={profile.industry ?? profile.sector ?? '—'}
      />
      <div className="space-y-4 p-4">
        {profile.longBusinessSummary ? (
          <div className="rounded-md border border-border bg-bg-elev/30 p-3">
            <div className="mb-1 flex items-center gap-2 text-[11px] uppercase tracking-widest text-fg-mute">
              <Building2 className="h-3 w-3" /> Business
            </div>
            <p className="line-clamp-5 text-[12px] leading-relaxed text-fg-dim">
              {profile.longBusinessSummary}
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px] md:grid-cols-3">
          <Stat label="Revenue Growth" value={pct(fin.revenueGrowth)} />
          <Stat label="Earnings Growth" value={pct(fin.earningsGrowth)} />
          <Stat label="Gross Margin" value={pct(fin.grossMargins)} />
          <Stat label="Operating Margin" value={pct(fin.operatingMargins)} />
          <Stat label="Profit Margin" value={pct(ks.profitMargins)} />
          <Stat label="ROE" value={pct(fin.returnOnEquity)} />
          <Stat label="Debt/Equity" value={fin.debtToEquity ? fin.debtToEquity.toFixed(2) : '—'} />
          <Stat label="Current Ratio" value={fin.currentRatio ? fin.currentRatio.toFixed(2) : '—'} />
          <Stat label="P/B" value={ks.priceToBook ? ks.priceToBook.toFixed(2) : '—'} />
          <Stat label="PEG" value={ks.pegRatio ? ks.pegRatio.toFixed(2) : '—'} />
          <Stat label="EV/EBITDA" value={ks.enterpriseToEbitda ? ks.enterpriseToEbitda.toFixed(2) : '—'} />
          <Stat label="FCF" value={fmtCompact(fin.freeCashflow)} />
          <Stat label="Op Cashflow" value={fmtCompact(fin.operatingCashflow)} />
          <Stat label="Short % Float" value={pct(ks.shortPercentOfFloat)} />
          <Stat label="Insider %" value={pct(ks.heldPercentInsiders)} />
          <Stat label="Institutional %" value={pct(ks.heldPercentInstitutions)} />
          <Stat label="Analyst Target" value={fin.targetMeanPrice ? `$${fin.targetMeanPrice.toFixed(2)}` : '—'} />
          <Stat label="Analyst Rec" value={fin.recommendationKey ?? '—'} />
        </div>
      </div>
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-border bg-bg-elev/30 px-2.5 py-1.5">
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="stat-num text-sm text-fg">{value as any}</div>
    </div>
  );
}

function pct(v: number | undefined | null): string {
  if (v == null || !isFinite(v)) return '—';
  return `${(v * 100).toFixed(2)}%`;
}
