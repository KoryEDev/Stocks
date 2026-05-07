import { IndicesStrip } from '@/components/dashboard/IndicesStrip';
import { WatchlistPanel } from '@/components/dashboard/WatchlistPanel';
import { SignalsPanel } from '@/components/dashboard/SignalsPanel';
import { MoversPanel } from '@/components/dashboard/MoversPanel';
import { AIPortfolioCard } from '@/components/dashboard/AIPortfolioCard';

export default function DashboardPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Markets</h1>
        <p className="text-[12px] text-fg-mute">
          Live indices, top movers, your watchlist, AI-surfaced ideas, and the AI portfolio.
        </p>
      </div>
      <IndicesStrip />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-5">
          <MoversPanel />
          <WatchlistPanel />
        </div>
        <div className="space-y-5">
          <AIPortfolioCard />
          <SignalsPanel />
        </div>
      </div>
    </div>
  );
}
