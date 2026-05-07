import { StockHeader } from '@/components/stock/StockHeader';
import { ChartPanel } from '@/components/stock/ChartPanel';
import { IndicatorsPanel } from '@/components/stock/IndicatorsPanel';
import { AIAnalysisPanel } from '@/components/stock/AIAnalysisPanel';
import { FundamentalsPanel } from '@/components/stock/FundamentalsPanel';
import { NewsPanel } from '@/components/stock/NewsPanel';

export const dynamic = 'force-dynamic';

export default function StockPage({ params }: { params: { symbol: string } }) {
  const symbol = decodeURIComponent(params.symbol).toUpperCase();
  return (
    <div className="space-y-5">
      <StockHeader symbol={symbol} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-5">
          <ChartPanel symbol={symbol} />
          <FundamentalsPanel symbol={symbol} />
          <NewsPanel symbol={symbol} />
        </div>
        <div className="space-y-5">
          <AIAnalysisPanel symbol={symbol} />
          <IndicatorsPanel symbol={symbol} />
        </div>
      </div>
    </div>
  );
}
