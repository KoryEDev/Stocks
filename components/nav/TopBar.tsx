'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Search, Sparkles, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Result = { symbol: string; name: string; exchange?: string; type?: string };

export function TopBar() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=8`);
        const json = await res.json();
        if (!cancelled && json.ok) {
          setResults(json.data ?? []);
          setActive(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const input = document.getElementById('global-search') as HTMLInputElement | null;
        input?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  function go(symbol: string) {
    if (!symbol) return;
    setOpen(false);
    setQ('');
    router.push(`/stocks/${encodeURIComponent(symbol.toUpperCase())}`);
  }

  return (
    <div className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-bg/80 px-5 backdrop-blur">
      <Link href="/" className="lg:hidden flex items-center gap-2 text-sm font-semibold">
        <Sparkles className="h-4 w-4 text-accent-glow" /> Alpha
      </Link>

      <div className="relative flex-1" ref={ref}>
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-mute" />
          <input
            id="global-search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => q && setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter') {
                const r = results[active];
                if (r) go(r.symbol);
                else if (q.trim()) go(q.trim());
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
            placeholder="Search ticker or company…"
            className="input pl-9 pr-14"
            autoComplete="off"
          />
          <span className="kbd absolute right-2 top-1/2 -translate-y-1/2">⌘K</span>
        </div>

        {open && (q.trim() || loading) && (
          <div className="absolute left-0 right-0 top-full z-40 mt-2 max-w-xl overflow-hidden rounded-xl border border-border bg-bg-panel/95 shadow-panel backdrop-blur">
            {loading && results.length === 0 ? (
              <div className="flex items-center gap-2 px-3 py-3 text-sm text-fg-dim">
                <Loader2 className="h-4 w-4 animate-spin" /> Searching…
              </div>
            ) : results.length === 0 ? (
              <div className="px-3 py-3 text-sm text-fg-dim">No matches. Press Enter to load &quot;{q.toUpperCase()}&quot; directly.</div>
            ) : (
              <ul className="max-h-80 overflow-auto py-1">
                {results.map((r, i) => (
                  <li key={r.symbol}>
                    <button
                      onClick={() => go(r.symbol)}
                      onMouseEnter={() => setActive(i)}
                      className={
                        'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ' +
                        (i === active ? 'bg-bg-hover' : 'hover:bg-bg-hover')
                      }
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-bg-elev px-1.5 py-0.5 font-mono text-[11px] text-fg">
                          {r.symbol}
                        </span>
                        <span className="text-fg-dim">{r.name}</span>
                      </div>
                      <span className="text-[11px] text-fg-mute">{r.exchange ?? r.type}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Link href="/discovery" className="btn-primary hidden sm:inline-flex">
        <Sparkles className="h-3.5 w-3.5" />
        Run AI Discovery
      </Link>
    </div>
  );
}
