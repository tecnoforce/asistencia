import { NextResponse } from 'next/server';
import { requerirSesion } from '@/lib/auth';
import { cabecerasDescarga, exportarXLSX } from '@/lib/excel/exportar';
import { respuestaError } from '@/lib/http';
import { listarEmpleados } from '@/lib/servicios/empleados';

export async function GET() {
  try {
    await requerirSesion();
    const { datos } = await listarEmpleados({ pagina: 1, tamano: 10000 });
    const buffer = await exportarXLSX(
      'Empleados',
      ['Número', 'Nombre', 'Puesto', 'Área', 'Estado', 'Municipio', 'Cuadrante', 'Estatus'],
      datos.map((e) => [
        e.numeroEmpleado,
        e.nombreCompleto,
        e.puesto ?? '',
        e.direccionArea ?? '',
        e.estado ?? '',
        e.municipio ?? '',
        e.cuadrante ?? '',
        e.estatus,
      ]),
    );
    return new NextResponse(new Uint8Array(buffer), {
      headers: cabecerasDescarga('empleados', 'xlsx'),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
