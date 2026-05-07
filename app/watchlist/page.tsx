import { WatchlistPanel } from '@/components/dashboard/WatchlistPanel';

export default function WatchlistPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Watchlist</h1>
        <p className="text-[12px] text-fg-mute">All tracked symbols with live quotes & sparklines.</p>
      </div>
      <WatchlistPanel />
    </div>
  );
}
