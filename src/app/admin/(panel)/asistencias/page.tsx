import { AccionesAsistencia } from '@/components/admin/acciones-asistencia';
import { RegistroManualForm } from '@/components/admin/registro-manual-form';
import { ContenedorTabla } from '@/components/admin/tabla-scroll';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Card, CardContent } from '@/components/ui/card';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';
import { leerSesion } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { consultarAsistencias } from '@/lib/servicios/asistencias-admin';
import { DateTime } from 'luxon';
import { formatearFechaMX, formatearHoraMX, ZONA } from '@/lib/tiempo';

export const dynamic = 'force-dynamic';

type Params = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function valor(params: Record<string, string | string[] | undefined>, clave: string): string {
  const dato = params[clave];
  return Array.isArray(dato) ? (dato[0] ?? '') : (dato ?? '');
}

export default async function AsistenciasPage({ searchParams }: Params) {
  const p = await searchParams;
  const sesion = await leerSesion();
  const puedeEscribir = sesion?.rol === 'ADMIN' || sesion?.rol === 'RH';
  const pagina = Math.max(1, Number(valor(p, 'pagina')) || 1);
  const resultado = await consultarAsistencias({
    fechaInicio: valor(p, 'fechaInicio') || undefined,
    fechaFin: valor(p, 'fechaFin') || undefined,
    empleadoId: Number(valor(p, 'empleadoId')) || undefined,
    cuadrante: Number(valor(p, 'cuadrante')) || undefined,
    puesto: valor(p, 'puesto') || undefined,
    origen: (valor(p, 'origen') || undefined) as 'KIOSCO' | 'MANUAL' | undefined,
    soloRetardos: valor(p, 'soloRetardos') === 'true',
    pagina,
    tamano: 25,
  });
  const empleados = await prisma.empleado.findMany({
    where: { estatus: 'ACTIVO' },
    select: { id: true, numeroEmpleado: true, nombreCompleto: true },
    orderBy: { nombreCompleto: 'asc' },
  });
  const hoy = DateTime.now().setZone(ZONA).toISODate() ?? '';
  const paginas = Math.max(1, Math.ceil(resultado.total / resultado.tamano));

  return (
    <>
      <TituloPagina
        titulo="Asistencias"
        descripcion={`${resultado.total} registros encontrados.`}
      />

      {puedeEscribir && (
        <Card className="mb-6">
          <CardContent className="p-4">
            <h2 className="mb-3 text-sm font-semibold">Registro manual</h2>
            <RegistroManualForm empleados={empleados} fechaHoy={hoy} />
          </CardContent>
        </Card>
      )}

      <Card className="mb-6">
        <CardContent className="p-4">
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-1">
              <label htmlFor="fechaInicio" className="text-xs font-medium">Desde</label>
              <FechaInput id="fechaInicio" name="fechaInicio" value={valor(p, 'fechaInicio')} />
            </div>
            <div className="space-y-1">
              <label htmlFor="fechaFin" className="text-xs font-medium">Hasta</label>
              <FechaInput id="fechaFin" name="fechaFin" value={valor(p, 'fechaFin')} />
            </div>
            <div className="space-y-1">
              <label htmlFor="empleadoId" className="text-xs font-medium">Empleado</label>
              <select id="empleadoId" name="empleadoId" defaultValue={valor(p, 'empleadoId')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todos</option>
                {empleados.map((e) => (
                  <option key={e.id} value={e.id}>{e.numeroEmpleado} · {e.nombreCompleto}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="cuadrante" className="text-xs font-medium">Cuadrante</label>
              <Input id="cuadrante" name="cuadrante" defaultValue={valor(p, 'cuadrante')} />
            </div>
            <div className="space-y-1">
              <label htmlFor="origen" className="text-xs font-medium">Origen</label>
              <select id="origen" name="origen" defaultValue={valor(p, 'origen')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todos</option>
                <option value="KIOSCO">Kiosco</option>
                <option value="MANUAL">Manual</option>
              </select>
            </div>
            <div className="flex items-end gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="soloRetardos" value="true" defaultChecked={valor(p, 'soloRetardos') === 'true'} />
                Solo retardos
              </label>
              <button type="submit" className="min-h-12 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg sm:w-auto">Filtrar</button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ContenedorTabla ariaLabel="Asistencias registradas">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-muted/60">
            <tr>
              {['Fecha', 'Hora', 'Número', 'Nombre', 'Origen', 'Observación', 'Acciones'].map((h) => (
                <th key={h} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {resultado.datos.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-foreground/60">No hay asistencias con esos filtros.</td></tr>
            ) : (
              resultado.datos.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="whitespace-nowrap px-3 py-2">{formatearFechaMX(a.fecha)}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{formatearHoraMX(a.hora)}</td>
                  <td className="px-3 py-2">{a.empleado.numeroEmpleado}</td>
                  <td className="px-3 py-2">{a.empleado.nombreCompleto}</td>
                  <td className="px-3 py-2">{a.origen}</td>
                  <td className="px-3 py-2">{a.observacion ?? '—'}</td>
                  <td className="px-3 py-2">
                    {puedeEscribir ? (
                      <AccionesAsistencia id={a.id} hora={formatearHoraMX(a.hora)} puedeEliminar={sesion?.rol === 'ADMIN'} />
                    ) : (
                      <span className="text-foreground/50">—</span>
                    )}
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
          {pagina > 1 && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?pagina=${pagina - 1}`}>Anterior</a>}
          {pagina < paginas && <a className="inline-flex min-h-12 items-center rounded-lg border border-border px-3" href={`?pagina=${pagina + 1}`}>Siguiente</a>}
        </div>
      </nav>
    </>
  );
}
