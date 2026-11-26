import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { cancelarImportacion } from '@/lib/servicios/importaciones';

type Contexto = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    return NextResponse.json(
      await cancelarImportacion(Number(id), Number(sesion.sub), ipDeRequest(request)),
    );
  } catch (error) {
    return respuestaError(error);
  }
}
