import type { Metadata } from 'next';
import './globals.css';
import { Sidebar } from '@/components/nav/Sidebar';
import { TopBar } from '@/components/nav/TopBar';
import { TickerTape } from '@/components/nav/TickerTape';

export const metadata: Metadata = {
  title: 'Alpha Terminal — AI Hedge-Fund Trading',
  description:
    'Hedge-fund-grade AI trading terminal: screening, technicals, fundamentals, AI analysis, background discovery, and paper trading.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex min-h-screen flex-1 flex-col">
            <TopBar />
            <TickerTape />
            <main className="flex-1 px-5 py-5 lg:px-7 lg:py-6">{children}</main>
            <footer className="border-t border-border px-5 py-3 text-[11px] text-fg-mute">
              Alpha Terminal · Data via Yahoo Finance · AI via Anthropic Claude · For research and
              paper-trading only — not investment advice.
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
