import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
      <div className="mb-2 text-3xl font-semibold tracking-tight text-fg">Page not found</div>
      <p className="mb-4 text-sm text-fg-dim">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/" className="btn-primary">Back to dashboard</Link>
    </div>
  );
}
