import { NextResponse } from 'next/server';
import { requerirSesion } from '@/lib/auth';
import { cabecerasDescarga, exportarCSV, exportarXLSX } from '@/lib/excel/exportar';
import { respuestaError } from '@/lib/http';
import { generarReporte } from '@/lib/servicios/reportes';
import { tipoReporteSchema } from '@/lib/validacion';

type Contexto = { params: Promise<{ tipo: string }> };

export async function GET(request: Request, { params }: Contexto) {
  try {
    await requerirSesion();
    const { tipo } = await params;
    const tipoValidado = tipoReporteSchema.parse(tipo.toLowerCase());
    const p = new URL(request.url).searchParams;
    const formato = p.get('formato') === 'csv' ? 'csv' : 'xlsx';
    const reporte = await generarReporte(tipoValidado, {
      fechaInicio: p.get('fechaInicio') ?? '',
      fechaFin: p.get('fechaFin') ?? '',
      empleadoId: p.get('empleadoId') ? Number(p.get('empleadoId')) : undefined,
      cuadrante: p.get('cuadrante') ? Number(p.get('cuadrante')) : undefined,
      puesto: p.get('puesto') ?? undefined,
      municipio: p.get('municipio') ?? undefined,
    });
    const buffer =
      formato === 'csv'
        ? exportarCSV(reporte.encabezados, reporte.filas)
        : await exportarXLSX(reporte.nombre, reporte.encabezados, reporte.filas);
    return new NextResponse(new Uint8Array(buffer), {
      headers: cabecerasDescarga(reporte.nombre, formato),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
