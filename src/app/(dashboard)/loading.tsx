export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite" aria-label="Cargando contenido">
      <div className="space-y-2">
        <div className="h-6 w-48 animate-pulse rounded-control bg-paper-sunken" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-control bg-paper-sunken" />
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card-base h-24 animate-pulse bg-paper-sunken/70" />
        ))}
      </div>
      <div className="card-base h-72 animate-pulse bg-paper-sunken/60" />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}
