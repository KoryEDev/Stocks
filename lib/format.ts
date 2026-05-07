export function fmtPrice(n: number | null | undefined, digits = 2) {
  if (n == null || !isFinite(n)) return '—';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function fmtPct(n: number | null | undefined, digits = 2, withSign = true) {
  if (n == null || !isFinite(n)) return '—';
  const v = n.toFixed(digits);
  if (!withSign) return `${v}%`;
  return `${n > 0 ? '+' : ''}${v}%`;
}

export function fmtCompact(n: number | null | undefined) {
  if (n == null || !isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(2)}K`;
  return n.toFixed(2);
}

export function fmtVolume(n: number | null | undefined) {
  return fmtCompact(n);
}

export function fmtDate(ts: number | string | Date | null | undefined) {
  if (ts == null) return '—';
  const d = ts instanceof Date ? ts : new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function fmtDateTime(ts: number | string | Date | null | undefined) {
  if (ts == null) return '—';
  const d = ts instanceof Date ? ts : new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function colorForChange(n: number | null | undefined): string {
  if (n == null || !isFinite(n) || n === 0) return 'text-fg-dim';
  return n > 0 ? 'text-bull' : 'text-bear';
}

export function bgForChange(n: number | null | undefined): string {
  if (n == null || !isFinite(n) || n === 0) return 'bg-bg-elev';
  return n > 0 ? 'bg-bull/10' : 'bg-bear/10';
}
