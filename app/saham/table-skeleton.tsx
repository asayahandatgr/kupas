export function TableSkeleton() {
  return (
    <div role="status" aria-live="polite" className="mt-8">
      <p className="text-sm text-ink-soft">Memuat harga saham Bursa Efek Indonesia…</p>
      <div className="mt-4 border-t-2 border-ink" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-rule py-4">
            <div className="h-4 w-16 bg-rule" />
            <div className="h-4 flex-1 bg-rule/60" />
            <div className="h-4 w-20 bg-rule" />
          </div>
        ))}
      </div>
    </div>
  );
}
