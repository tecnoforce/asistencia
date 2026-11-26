export function TituloPagina({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: string;
  descripcion?: string;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        {descripcion && <p className="mt-1 text-sm text-foreground/60">{descripcion}</p>}
      </div>
      {acciones && <div className="w-full sm:w-auto">{acciones}</div>}
    </div>
  );
}
