import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { borrarCookieSesion, leerSesion } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await leerSesion();
    if (sesion) {
      await prisma.usuarioAdmin.update({
        where: { id: Number(sesion.sub) },
        data: { tokenVersion: { increment: 1 } },
      });
      await registrarAuditoria({
        usuarioId: Number(sesion.sub),
        accion: 'LOGOUT',
        entidad: 'USUARIO_ADMIN',
        entidadId: sesion.sub,
        ip: ipDeRequest(request),
      });
    }
    await borrarCookieSesion();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return respuestaError(error);
  }
}
