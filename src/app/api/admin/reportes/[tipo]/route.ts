import { NextResponse } from 'next/server';
import { requerirSesion } from '@/lib/auth';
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
    return NextResponse.json(
      await generarReporte(tipoValidado, {
        fechaInicio: p.get('fechaInicio') ?? '',
        fechaFin: p.get('fechaFin') ?? '',
        empleadoId: p.get('empleadoId') ? Number(p.get('empleadoId')) : undefined,
        cuadrante: p.get('cuadrante') ? Number(p.get('cuadrante')) : undefined,
        puesto: p.get('puesto') ?? undefined,
        municipio: p.get('municipio') ?? undefined,
      }),
    );
  } catch (error) {
    return respuestaError(error);
  }
}
