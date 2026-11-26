import { NextResponse } from 'next/server';
import { cuerpo, ipDeRequest, respuestaError, userAgentDeRequest } from '@/lib/http';
import { consumirLimite } from '@/lib/rate-limit';
import { registrarEnKiosco } from '@/lib/servicios/asistencia';
import { registrarSchema } from '@/lib/validacion';

export async function POST(request: Request) {
  try {
    await consumirLimite('registrar', ipDeRequest(request) ?? 'anonimo');
    const { numeroEmpleado } = await cuerpo(request, registrarSchema);
    const resultado = await registrarEnKiosco(numeroEmpleado, {
      ip: ipDeRequest(request),
      userAgent: userAgentDeRequest(request),
    });
    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    return respuestaError(error);
  }
}
