import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { cabecerasDescarga } from '@/lib/excel/exportar';
import { respuestaError } from '@/lib/http';
import { plantillaExcel } from '@/lib/servicios/importaciones';

export async function GET() {
  try {
    await requerirRol('ADMIN', 'RH');
    const buffer = await plantillaExcel();
    return new NextResponse(new Uint8Array(buffer), {
      headers: cabecerasDescarga('plantilla_empleados', 'xlsx'),
    });
  } catch (error) {
    return respuestaError(error);
  }
}
