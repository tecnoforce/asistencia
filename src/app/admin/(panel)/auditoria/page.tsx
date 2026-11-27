import { ContenedorTabla } from '@/components/admin/tabla-scroll';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { prisma } from '@/lib/db';
import { paginacion } from '@/lib/http';
import { formatearFechaVisible, formatearHoraMX } from '@/lib/tiempo';

export const dynamic = 'force-dynamic';

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = await searchParams;
  const accion = Array.isArray(p.accion) ? (p.accion[0] ?? '') : (p.accion ?? '');
  const { pagina, tamano, skip } = paginacion(new URLSearchParams(accion ? { accion } : {}));
  const donde = accion ? { accion: { contains: accion, mode: 'insensitive' as const } } : {};
  const [registros, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: donde,
      include: { usuario: { select: { nombre: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: tamano,
    }),
    prisma.auditLog.count({ where: donde }),
  ]);
  const paginas = Math.max(1, Math.ceil(total / tamano));

  return (
    <>
      <TituloPagina titulo="Bitácora de auditoría" descripcion={`${total} eventos registrados.`} />
      <Card className="mb-6">
        <CardContent className="p-4">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="accion" className="text-xs font-medium">Acción</label>
              <Input id="accion" name="accion" placeholder="Ej. LOGIN" defaultValue={accion} />
            </div>
            <button type="submit" className="min-h-12 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg sm:w-auto">Filtrar</button>
            <a href="/admin/auditoria" className="inline-flex min-h-12 items-center text-sm text-primary underline">Limpiar</a>
          </form>
        </CardContent>
      </Card>
      <ContenedorTabla ariaLabel="Bitácora de auditoría">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-muted/60">
            <tr>
              {['Fecha', 'Hora', 'Acción', 'Entidad', 'Usuario', 'IP', 'Detalle'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {registros.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-foreground/60">No hay eventos.</td></tr>
            ) : (
              registros.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="whitespace-nowrap px-3 py-2">{formatearFechaVisible(r.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatearHoraMX(r.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2">{r.accion}</td>
                  <td className="px-3 py-2">{r.entidad ? `${r.entidad} ${r.entidadId ?? ''}` : '—'}</td>
                  <td className="px-3 py-2">{r.usuario?.nombre ?? (r.usuarioId ? `ID ${r.usuarioId}` : 'Sistema')}</td>
                  <td className="px-3 py-2">{r.ip ?? '—'}</td>
                  <td className="max-w-xs truncate px-3 py-2 text-foreground/70">
                    {r.detalle ? JSON.stringify(r.detalle) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ContenedorTabla>
      <nav aria-label="Paginación" className="mt-4 flex items-center justify-between text-sm">
        <span>Página {pagina} de {paginas}</span>
        <div className="flex gap-2">
          {pagina > 1 && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?accion=${accion}&pagina=${pagina - 1}`}>Anterior</a>}
          {pagina < paginas && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?accion=${accion}&pagina=${pagina + 1}`}>Siguiente</a>}
        </div>
      </nav>
    </>
  );
}
