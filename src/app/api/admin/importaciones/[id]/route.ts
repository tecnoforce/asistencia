import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { paginacion, respuestaError } from '@/lib/http';
import { obtenerImportacion } from '@/lib/servicios/importaciones';

type Contexto = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Contexto) {
  try {
    await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const { pagina, tamano } = paginacion(new URL(request.url).searchParams);
    return NextResponse.json(await obtenerImportacion(Number(id), pagina, tamano));
  } catch (error) {
    return respuestaError(error);
  }
}
