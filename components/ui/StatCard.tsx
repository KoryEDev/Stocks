import { cn } from '@/lib/utils';
import { colorForChange } from '@/lib/format';

export function StatCard({
  label,
  value,
  delta,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  delta?: number | null;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('panel px-4 py-3', className)}>
      <div className="text-[10px] uppercase tracking-widest text-fg-mute">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <div className="stat-num text-xl font-semibold text-fg">{value}</div>
        {delta != null ? (
          <span className={cn('stat-num text-xs font-medium', colorForChange(delta))}>
            {delta > 0 ? '+' : ''}
            {delta.toFixed(2)}%
          </span>
        ) : null}
      </div>
      {hint ? <div className="mt-1 text-[11px] text-fg-mute">{hint}</div> : null}
    </div>
  );
}
