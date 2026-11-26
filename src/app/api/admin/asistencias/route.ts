import { NextResponse } from 'next/server';
import { requerirRol, requerirSesion } from '@/lib/auth';
import { cuerpo, ipDeRequest, paginacion, respuestaError, validarOrigin } from '@/lib/http';
import { consultarAsistencias, registrarManual } from '@/lib/servicios/asistencias-admin';
import { asistenciaManualSchema } from '@/lib/validacion';

export async function GET(request: Request) {
  try {
    await requerirSesion();
    const p = new URL(request.url).searchParams;
    const { pagina, tamano } = paginacion(p);
    return NextResponse.json(
      await consultarAsistencias({
        fechaInicio: p.get('fechaInicio') ?? undefined,
        fechaFin: p.get('fechaFin') ?? undefined,
        empleadoId: p.get('empleadoId') ? Number(p.get('empleadoId')) : undefined,
        cuadrante: p.get('cuadrante') ? Number(p.get('cuadrante')) : undefined,
        puesto: p.get('puesto') ?? undefined,
        origen: (p.get('origen') as 'KIOSCO' | 'MANUAL' | null) ?? undefined,
        soloRetardos: p.get('soloRetardos') === 'true',
        pagina,
        tamano,
      }),
    );
  } catch (error) {
    return respuestaError(error);
  }
}

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const datos = await cuerpo(request, asistenciaManualSchema);
    return NextResponse.json(
      await registrarManual(datos, { id: Number(sesion.sub), nombre: sesion.nombre }, ipDeRequest(request)),
      { status: 201 },
    );
  } catch (error) {
    return respuestaError(error);
  }
}
