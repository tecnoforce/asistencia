import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { corregirHora, eliminarAsistencia } from '@/lib/servicios/asistencias-admin';
import { correccionAsistenciaSchema, eliminacionSchema } from '@/lib/validacion';

type Contexto = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const datos = await cuerpo(request, correccionAsistenciaSchema);
    return NextResponse.json(
      await corregirHora(Number(id), datos, { id: Number(sesion.sub), nombre: sesion.nombre }, ipDeRequest(request)),
    );
  } catch (error) {
    return respuestaError(error);
  }
}

export async function DELETE(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const { id } = await params;
    const datos = await cuerpo(request, eliminacionSchema);
    return NextResponse.json(
      await eliminarAsistencia(Number(id), datos.motivo, { id: Number(sesion.sub), nombre: sesion.nombre }, ipDeRequest(request)),
    );
  } catch (error) {
    return respuestaError(error);
  }
}
