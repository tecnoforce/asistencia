import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { paginacion, respuestaError } from '@/lib/http';
import { listarImportaciones } from '@/lib/servicios/importaciones';

export async function GET(request: Request) {
  try {
    await requerirRol('ADMIN', 'RH');
    const { pagina, tamano } = paginacion(new URL(request.url).searchParams);
    return NextResponse.json(await listarImportaciones(pagina, tamano));
  } catch (error) {
    return respuestaError(error);
  }
}
