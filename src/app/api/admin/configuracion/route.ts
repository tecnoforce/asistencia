import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol } from '@/lib/auth';
import { obtenerConfiguracion, guardarConfiguracion } from '@/lib/config';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { configuracionSchema } from '@/lib/validacion';

export async function GET() {
  try {
    await requerirRol('ADMIN');
    return NextResponse.json(await obtenerConfiguracion());
  } catch (error) {
    return respuestaError(error);
  }
}

export async function PUT(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const datos = await cuerpo(request, configuracionSchema);
    await guardarConfiguracion({
      ...datos,
      diasLaborales: datos.diasLaborales ? datos.diasLaborales.split(',').map(Number) : undefined,
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'CAMBIAR_CONFIGURACION',
      entidad: 'CONFIGURACION',
      detalle: datos,
      ip: ipDeRequest(request),
    });
    return NextResponse.json(await obtenerConfiguracion());
  } catch (error) {
    return respuestaError(error);
  }
}
