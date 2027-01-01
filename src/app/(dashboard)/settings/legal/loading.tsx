export default function Loading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded bg-muted animate-pulse" />
        <div className="h-4 w-72 rounded bg-muted animate-pulse" />
      </div>
      {[1, 2, 3].map((i) => (
        <div key={i} className="rounded-lg border p-6 space-y-4 animate-pulse">
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="h-9 w-full rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
