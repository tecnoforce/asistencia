import Link from 'next/link';
import { GraficaAsistencias } from '@/components/admin/grafica-asistencias';
import { TablaGenerica } from '@/components/admin/tabla-generica';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Card, CardContent } from '@/components/ui/card';
import { datosDashboard } from '@/lib/servicios/reportes';

export const dynamic = 'force-dynamic';

function Tarjeta({ titulo, valor, detalle }: { titulo: string; valor: string | number; detalle?: string }) {
  return (
    <Card>
      <CardContent className="space-y-1 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-foreground/60">{titulo}</p>
        <p className="text-3xl font-bold tabular-nums">{valor}</p>
        {detalle && <p className="text-xs text-foreground/60">{detalle}</p>}
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const datos = await datosDashboard();
  return (
    <>
      <TituloPagina
        titulo="Dashboard"
        descripcion="Resumen de asistencia del día."
        acciones={
          <Link href="/admin/reportes" className="text-sm font-medium text-primary underline">
            Ver reportes
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tarjeta titulo="Empleados activos" valor={datos.activos} />
        <Tarjeta
          titulo="Asistencias de hoy"
          valor={datos.asistenciasHoy}
          detalle={datos.porcentaje === null ? 'No aplica (día no hábil)' : `${datos.porcentaje}% del total`}
        />
        <Tarjeta titulo="Retardos de hoy" valor={datos.retardosHoy} />
        <Tarjeta titulo="Faltantes de hoy" valor={datos.faltantes.length} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <GraficaAsistencias datos={datos.serie14} />
        <Card>
          <CardContent className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">Asistencia por cuadrante (hoy)</h2>
            {datos.porCuadrante.length === 0 ? (
              <p className="text-sm text-foreground/60">Sin registros el día de hoy.</p>
            ) : (
              <ul className="space-y-2">
                {datos.porCuadrante.map((item) => (
                  <li key={item.cuadrante} className="flex justify-between text-sm">
                    <span>Cuadrante {item.cuadrante}</span>
                    <strong className="tabular-nums">{item.total}</strong>
                  </li>
                ))}
              </ul>
            )}
            {datos.ultimaImportacion && (
              <p className="border-t border-border pt-3 text-xs text-foreground/60">
                Última importación: {datos.ultimaImportacion.nombreArchivo} ·{' '}
                {datos.ultimaImportacion.insertados} insertados · {datos.ultimaImportacion.estado}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Faltantes de hoy</h2>
        <TablaGenerica
          encabezados={['Número', 'Nombre', 'Cuadrante']}
          filas={datos.faltantes.map((e) => [e.numeroEmpleado, e.nombreCompleto, e.cuadrante ?? '—'])}
          vacio={datos.diaHabil ? 'Todos los empleados registraron asistencia.' : 'Hoy no es día hábil.'}
        />
      </section>
    </>
  );
}
