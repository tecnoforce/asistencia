import { notFound } from 'next/navigation';
import { BajarEmpleado } from '@/components/admin/bajar-empleado';
import { EmpleadoForm } from '@/components/admin/empleado-form';
import { TablaGenerica } from '@/components/admin/tabla-generica';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { leerSesion } from '@/lib/auth';
import { AppError } from '@/lib/errores';
import { detalleEmpleado, sanitizarEmpleado } from '@/lib/servicios/empleados';
import { formatearFechaMX, formatearHoraMX } from '@/lib/tiempo';

export const dynamic = 'force-dynamic';

export default async function DetalleEmpleadoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sesion = await leerSesion();
  let empleado;
  try {
    empleado = await detalleEmpleado(Number(id));
  } catch (error) {
    if (error instanceof AppError && error.codigo === 'NO_ENCONTRADO') notFound();
    throw error;
  }
  const revelar = sesion?.rol === 'ADMIN' || sesion?.rol === 'RH';
  const seguro = sanitizarEmpleado(empleado as unknown as Record<string, unknown>, revelar);

  const campos: [string, string | number | null | undefined][] = [
    ['Número', seguro.numeroEmpleado as string],
    ['Nombre', seguro.nombreCompleto as string],
    ['Puesto', (seguro.puesto as string) || '—'],
    ['Área', (seguro.direccionArea as string) || '—'],
    ['Estado / Municipio', `${(seguro.estado as string) || '—'} / ${(seguro.municipio as string) || '—'}`],
    ['Cuadrante', (seguro.cuadrante as number) || '—'],
    ['Contratación', seguro.fechaContratacion ? formatearFechaMX(seguro.fechaContratacion as string) : '—'],
    ['Teléfono', (seguro.telefono as string) || '—'],
    ['Teléfono de emergencia', (seguro.telefonoEmergencia as string) || '—'],
    ['Correo', (seguro.correo as string) || '—'],
    ['RFC', (seguro.rfc as string) || '—'],
    ['CURP', (seguro.curp as string) || '—'],
    ['NSS', (seguro.nss as string) || '—'],
    ['Domicilio', (seguro.domicilio as string) || '—'],
    ['C.P.', (seguro.codigoPostal as string) || '—'],
    ['Escolaridad', (seguro.escolaridad as string) || '—'],
    ['Estatus', seguro.estatus as string],
    ['Origen', seguro.importacion ? (seguro.importacion as { nombreArchivo: string }).nombreArchivo : 'Alta manual'],
  ];

  return (
    <>
      <TituloPagina
        titulo={seguro.nombreCompleto as string}
        descripcion={`Número de empleado ${seguro.numeroEmpleado as string}`}
        acciones={<Badge variant={seguro.estatus === 'ACTIVO' ? 'success' : 'danger'}>{seguro.estatus as string}</Badge>}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Datos generales</h2>
            <dl className="space-y-2 text-sm">
              {campos.map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex justify-between gap-4 border-b border-border py-1 last:border-0">
                  <dt className="text-foreground/60">{etiqueta}</dt>
                  <dd className="text-right font-medium">{String(valor)}</dd>
                </div>
              ))}
            </dl>
            {revelar && (
              <div className="mt-5 border-t border-border pt-5">
                <h3 className="mb-3 text-sm font-semibold">Cambiar estatus</h3>
                <BajarEmpleado id={empleado.id} estatus={empleado.estatus} />
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Incidencias recientes</h2>
            {empleado.incidencias.length === 0 ? (
              <p className="text-sm text-foreground/60">Sin incidencias registradas.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {empleado.incidencias.map((i) => (
                  <li key={i.id} className="flex justify-between border-b border-border py-1">
                    <span>{i.tipo}</span>
                    <span>{formatearFechaMX(i.fechaInicio)} – {formatearFechaMX(i.fechaFin)}</span>
                  </li>
                ))}
              </ul>
            )}
            <h2 className="mb-3 mt-6 text-lg font-semibold">Asistencias del mes</h2>
            <TablaGenerica
              encabezados={['Fecha', 'Hora', 'Origen']}
              filas={empleado.asistenciasMes.map((a) => [formatearFechaMX(a.fecha), formatearHoraMX(a.hora), a.origen])}
              vacio="Sin asistencias este mes."
            />
          </CardContent>
        </Card>
      </div>
      {revelar && (
        <Card className="mt-6">
          <CardContent className="p-5">
            <h2 className="mb-4 text-lg font-semibold">Editar empleado</h2>
            <EmpleadoForm id={empleado.id} empleado={empleado as unknown as Partial<Record<'numeroEmpleado' | 'nombreCompleto' | 'puesto' | 'direccionArea' | 'estado' | 'municipio' | 'cuadrante' | 'fechaContratacion' | 'telefono' | 'telefonoEmergencia' | 'correo' | 'rfc' | 'curp' | 'nss' | 'domicilio' | 'codigoPostal' | 'escolaridad', string | number | null>>} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
