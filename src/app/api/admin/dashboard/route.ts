import { NextResponse } from 'next/server';
import { requerirSesion } from '@/lib/auth';
import { respuestaError } from '@/lib/http';
import { datosDashboard } from '@/lib/servicios/reportes';

export async function GET() {
  try {
    await requerirSesion();
    return NextResponse.json(await datosDashboard());
  } catch (error) {
    return respuestaError(error);
  }
}
