export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="skeleton h-16 w-full" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="skeleton h-64 w-full lg:col-span-2" />
        <div className="skeleton h-64 w-full" />
      </div>
    </div>
  );
}
