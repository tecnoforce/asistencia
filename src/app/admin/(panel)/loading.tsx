export default function Cargando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando información">
      <div className="h-8 w-56 animate-pulse rounded bg-muted" />
      <div className="h-40 animate-pulse rounded-card bg-muted" />
      <div className="h-64 animate-pulse rounded-card bg-muted" />
    </div>
  );
}
