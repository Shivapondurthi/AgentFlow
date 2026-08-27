export default function Skeleton({ className = '', lines = 1 }) {
  if (lines > 1) {
    return (
      <div className="space-y-2" aria-hidden="true">
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            className={`animate-pulse rounded bg-slate-200 ${className || 'h-4 w-full'}`}
          />
        ))}
      </div>
    );
  }

  return <div className={`animate-pulse rounded bg-slate-200 ${className}`} aria-hidden="true" />;
}
