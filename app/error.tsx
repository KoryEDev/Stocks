'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel mx-auto max-w-xl p-6 text-center">
      <div className="mb-2 text-2xl font-semibold text-bear">Something broke</div>
      <p className="mb-3 text-sm text-fg-dim">{error.message}</p>
      <button onClick={reset} className="btn-primary">Retry</button>
    </div>
  );
}
