import { NextResponse } from 'next/server';
import { ipDeRequest, cuerpo, respuestaError } from '@/lib/http';
import { consumirLimite } from '@/lib/rate-limit';
import { buscarParaKiosco } from '@/lib/servicios/asistencia';
import { buscarSchema } from '@/lib/validacion';

export async function POST(request: Request) {
  try {
    await consumirLimite('buscar', ipDeRequest(request) ?? 'anonimo');
    const { numeroEmpleado } = await cuerpo(request, buscarSchema);
    const resultado = await buscarParaKiosco(numeroEmpleado);
    return NextResponse.json(resultado);
  } catch (error) {
    return respuestaError(error);
  }
}
