import Link from 'next/link';
import { TablaGenerica } from '@/components/admin/tabla-generica';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { leerSesion } from '@/lib/auth';
import { listarEmpleados, opcionesFiltrosEmpleados, sanitizarEmpleado } from '@/lib/servicios/empleados';
import { formatearFechaMX } from '@/lib/tiempo';

export const dynamic = 'force-dynamic';

type Params = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function valor(params: Record<string, string | string[] | undefined>, clave: string): string {
  const dato = params[clave];
  return Array.isArray(dato) ? (dato[0] ?? '') : (dato ?? '');
}

export default async function EmpleadosPage({ searchParams }: Params) {
  const p = await searchParams;
  const sesion = await leerSesion();
  const pagina = Math.max(1, Number(valor(p, 'pagina')) || 1);
  const revelar = sesion?.rol === 'ADMIN' || sesion?.rol === 'RH';
  const [resultado, opciones] = await Promise.all([
    listarEmpleados({
      q: valor(p, 'q') || undefined,
      estatus: (valor(p, 'estatus') || undefined) as 'ACTIVO' | 'BAJA' | undefined,
      cuadrante: Number(valor(p, 'cuadrante')) || undefined,
      puesto: valor(p, 'puesto') || undefined,
      direccionArea: valor(p, 'direccionArea') || undefined,
      municipio: valor(p, 'municipio') || undefined,
      pagina,
      tamano: 25,
    }),
    opcionesFiltrosEmpleados(),
  ]);
  const paginas = Math.max(1, Math.ceil(resultado.total / resultado.tamano));
  const paramsFiltro = new URLSearchParams(
    Object.entries(p).flatMap(([clave, dato]) =>
      dato && clave !== 'pagina' ? [[clave, Array.isArray(dato) ? (dato[0] ?? '') : dato]] : [],
    ),
  );

  return (
    <>
      <TituloPagina
        titulo="Empleados"
        descripcion={`${resultado.total} registros en el catálogo.`}
        acciones={
          <div className="flex gap-2">
            <a href="/api/admin/empleados/exportar" download>
              <Button variant="outline" size="sm">Exportar Excel</Button>
            </a>
            {revelar && (
              <Link href="/admin/empleados/nuevo">
                <Button size="sm">Nuevo empleado</Button>
              </Link>
            )}
          </div>
        }
      />

      <Card className="mb-6">
        <CardContent className="p-4">
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-1">
              <label htmlFor="q" className="text-xs font-medium">Buscar</label>
              <Input id="q" name="q" placeholder="Número o nombre" defaultValue={valor(p, 'q')} />
            </div>
            <div className="space-y-1">
              <label htmlFor="estatus" className="text-xs font-medium">Estatus</label>
              <select id="estatus" name="estatus" defaultValue={valor(p, 'estatus')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todos</option>
                <option value="ACTIVO">Activo</option>
                <option value="BAJA">Baja</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="puesto" className="text-xs font-medium">Puesto</label>
              <select id="puesto" name="puesto" defaultValue={valor(p, 'puesto')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todos</option>
                {opciones.puestos.map((puesto) => <option key={puesto} value={puesto}>{puesto}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="direccionArea" className="text-xs font-medium">Área</label>
              <select id="direccionArea" name="direccionArea" defaultValue={valor(p, 'direccionArea')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todas</option>
                {opciones.areas.map((area) => <option key={area} value={area}>{area}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="cuadrante" className="text-xs font-medium">Cuadrante</label>
              <select id="cuadrante" name="cuadrante" defaultValue={valor(p, 'cuadrante')} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
                <option value="">Todos</option>
                {opciones.cuadrantes.map((cuadrante) => <option key={cuadrante} value={cuadrante}>{cuadrante}</option>)}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" size="md">Filtrar</Button>
              <Link href="/admin/empleados" className="text-sm text-primary underline">Limpiar</Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <TablaGenerica
        encabezados={['Número', 'Nombre', 'Puesto', 'Área', 'Municipio', 'Cuadrante', 'Estatus', 'Contratación']}
        filas={resultado.datos.map((e) => {
          const seguro = sanitizarEmpleado(e as unknown as Record<string, unknown>, revelar);
          return [
            seguro.numeroEmpleado as string,
            seguro.nombreCompleto as string,
            (seguro.puesto as string) ?? '—',
            (seguro.direccionArea as string) ?? '—',
            (seguro.municipio as string) ?? '—',
            (seguro.cuadrante as number) ?? '—',
            seguro.estatus as string,
            seguro.fechaContratacion ? formatearFechaMX(seguro.fechaContratacion as string) : '—',
          ];
        })}
        vacio="No hay empleados con esos filtros."
      />

      <nav aria-label="Paginación" className="mt-4 flex items-center justify-between text-sm">
        <span>Página {pagina} de {paginas}</span>
        <div className="flex gap-2">
          {pagina > 1 && (
            <Link href={`/admin/empleados?${paramsFiltro}&pagina=${pagina - 1}`} className="rounded-lg border border-border px-3 py-2">Anterior</Link>
          )}
          {pagina < paginas && (
            <Link href={`/admin/empleados?${paramsFiltro}&pagina=${pagina + 1}`} className="rounded-lg border border-border px-3 py-2">Siguiente</Link>
          )}
        </div>
      </nav>
      <div className="mt-4 flex flex-wrap gap-2 text-xs text-foreground/60">
        <Badge variant="info">Datos sensibles enmascarados para consulta</Badge>
      </div>
    </>
  );
}
