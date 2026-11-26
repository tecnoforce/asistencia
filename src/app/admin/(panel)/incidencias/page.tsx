import { IncidenciaForm } from '@/components/admin/incidencia-form';
import { ContenedorTabla } from '@/components/admin/tabla-scroll';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/db';
import { paginacion } from '@/lib/http';
import { formatearFechaMX } from '@/lib/tiempo';

export const dynamic = 'force-dynamic';

export default async function IncidenciasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = await searchParams;
  const { pagina, tamano, skip } = paginacion(new URLSearchParams(
    Object.entries(p).flatMap(([clave, dato]) =>
      dato && typeof dato === 'string' ? [[clave, dato]] : [],
    ),
  ));
  const [empleados, incidencias, total] = await Promise.all([
    prisma.empleado.findMany({
      where: { estatus: 'ACTIVO' },
      select: { id: true, numeroEmpleado: true, nombreCompleto: true },
      orderBy: { nombreCompleto: 'asc' },
    }),
    prisma.incidencia.findMany({
      include: { empleado: { select: { numeroEmpleado: true, nombreCompleto: true } } },
      orderBy: { fechaInicio: 'desc' },
      skip,
      take: tamano,
    }),
    prisma.incidencia.count(),
  ]);
  const paginas = Math.max(1, Math.ceil(total / tamano));

  return (
    <>
      <TituloPagina titulo="Incidencias" descripcion="Permisos, incapacidades, vacaciones y comisiones." />
      <Card className="mb-6">
        <CardContent className="p-4">
          <h2 className="mb-3 text-sm font-semibold">Nueva incidencia</h2>
          <IncidenciaForm empleados={empleados} />
        </CardContent>
      </Card>
      <ContenedorTabla ariaLabel="Incidencias registradas">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-muted/60">
            <tr>
              {['Empleado', 'Tipo', 'Inicio', 'Fin', 'Nota'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {incidencias.length === 0 ? (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-foreground/60">Sin incidencias registradas.</td></tr>
            ) : (
              incidencias.map((i) => (
                <tr key={i.id} className="border-t border-border">
                  <td className="px-3 py-2">{i.empleado.numeroEmpleado} · {i.empleado.nombreCompleto}</td>
                  <td className="px-3 py-2">{i.tipo}</td>
                  <td className="px-3 py-2">{formatearFechaMX(i.fechaInicio)}</td>
                  <td className="px-3 py-2">{formatearFechaMX(i.fechaFin)}</td>
                  <td className="px-3 py-2">{i.nota ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ContenedorTabla>
      <nav aria-label="Paginación" className="mt-4 flex items-center justify-between text-sm">
        <span>Página {pagina} de {paginas}</span>
        <div className="flex gap-2">
          {pagina > 1 && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?pagina=${pagina - 1}`}>Anterior</a>}
          {pagina < paginas && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?pagina=${pagina + 1}`}>Siguiente</a>}
        </div>
      </nav>
    </>
  );
}
