'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Search,
  ListChecks,
  Briefcase,
  Sparkles,
  Bell,
  History,
  Activity,
  TrendingUp,
  Wand2,
  Bot,
} from 'lucide-react';

const ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/strategies', label: 'Strategies', icon: Wand2 },
  { href: '/screener', label: 'Screener', icon: Search },
  { href: '/discovery', label: 'AI Discovery', icon: Sparkles },
  { href: '/ai-portfolio', label: 'AI Portfolio', icon: Bot },
  { href: '/watchlist', label: 'Watchlist', icon: ListChecks },
  { href: '/portfolio', label: 'My Portfolio', icon: Briefcase },
  { href: '/heatmap', label: 'Heatmap', icon: Activity },
  { href: '/backtest', label: 'Backtest', icon: History },
  { href: '/alerts', label: 'Alerts', icon: Bell },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-56 shrink-0 border-r border-border bg-bg-panel/60 px-3 py-4 lg:flex lg:flex-col">
      <Link href="/" className="mb-6 flex items-center gap-2 px-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg border border-accent/40 bg-accent/15 text-accent-glow shadow-glow">
          <TrendingUp className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-wide text-fg">Alpha Terminal</div>
          <div className="text-[10px] text-fg-mute">AI Hedge-Fund Trading</div>
        </div>
      </Link>

      <nav className="flex flex-col gap-0.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors',
                active
                  ? 'border border-accent/30 bg-accent/10 text-accent-glow shadow-[0_0_0_1px_rgba(124,92,255,0.15)]'
                  : 'border border-transparent text-fg-dim hover:bg-bg-elev hover:text-fg',
              )}
            >
              <Icon className={cn('h-4 w-4', active ? 'text-accent-glow' : 'text-fg-mute group-hover:text-fg')} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-lg border border-border bg-bg-elev/50 p-3 text-[11px] text-fg-mute">
        <div className="mb-1 flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-1.5 animate-pulseGlow rounded-full bg-bull" />
          <span className="font-semibold text-fg-dim">Discovery engine</span>
        </div>
        Background scan runs every 15m. Signals are persisted and surfaced on the dashboard.
      </div>
    </aside>
  );
}
