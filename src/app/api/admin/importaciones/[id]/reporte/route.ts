import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { cabecerasDescarga } from '@/lib/excel/exportar';
import { respuestaError } from '@/lib/http';
import { reporteImportacion } from '@/lib/servicios/importaciones';

type Contexto = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Contexto) {
  try {
    await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const buffer = await reporteImportacion(Number(id));
    return new NextResponse(new Uint8Array(buffer), {
      headers: cabecerasDescarga('resultado_importacion', 'xlsx'),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
