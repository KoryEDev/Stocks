'use client';

import { useEffect, useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/Panel';
import { fmtDateTime } from '@/lib/format';
import { Newspaper } from 'lucide-react';

type NewsItem = { title: string; link: string; publisher?: string; published?: string };

export function NewsPanel({ symbol }: { symbol: string }) {
  const [items, setItems] = useState<NewsItem[]>([]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/news?symbol=${symbol}&count=12`)
      .then((r) => r.json())
      .then((j) => {
        if (alive && j.ok) setItems(j.data);
      });
    return () => {
      alive = false;
    };
  }, [symbol]);

  return (
    <Panel>
      <PanelHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-info" /> News
          </span>
        }
        subtitle="Latest headlines"
      />
      <div className="divide-y divide-border/60">
        {items.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-fg-dim">No headlines available.</div>
        ) : (
          items.map((n, i) => (
            <a
              key={i}
              href={n.link}
              target="_blank"
              rel="noreferrer"
              className="block px-4 py-3 transition hover:bg-bg-hover/40"
            >
              <div className="line-clamp-2 text-[13px] text-fg">{n.title}</div>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-fg-mute">
                <span>{n.publisher ?? 'Unknown'}</span>
                <span>·</span>
                <span>{fmtDateTime(n.published)}</span>
              </div>
            </a>
          ))
        )}
      </div>
    </Panel>
  );
}
