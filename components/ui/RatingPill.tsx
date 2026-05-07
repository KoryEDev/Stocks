import { cn } from '@/lib/utils';
import type { AISignal } from '@/lib/types';

const STYLES: Record<AISignal['rating'], string> = {
  STRONG_BUY: 'border-bull/50 bg-bull/15 text-bull',
  BUY: 'border-bull/30 bg-bull/10 text-bull',
  HOLD: 'border-warn/30 bg-warn/10 text-warn',
  AVOID: 'border-bear/30 bg-bear/10 text-bear',
};

const LABELS: Record<AISignal['rating'], string> = {
  STRONG_BUY: 'STRONG BUY',
  BUY: 'BUY',
  HOLD: 'HOLD',
  AVOID: 'AVOID',
};

export function RatingPill({ rating, className }: { rating: AISignal['rating']; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-wider', STYLES[rating], className)}>
      {LABELS[rating]}
    </span>
  );
}

export function ScoreBar({ score, className }: { score: number; className?: string }) {
  const tone = score >= 65 ? 'bg-bull' : score < 40 ? 'bg-bear' : 'bg-warn';
  return (
    <div className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-bg-elev', className)}>
      <div className={cn('absolute inset-y-0 left-0', tone)} style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
    </div>
  );
}
