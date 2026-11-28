import { NextResponse } from 'next/server';
import { z } from 'zod';
import { registrarAuditoria } from '@/lib/auditoria';
import {
  establecerCookieSesion,
  crearToken,
  verificarContrasena,
} from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AppError } from '@/lib/errores';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';

const esquema = z.object({
  email: z.string().trim().email().max(150),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const { email, password } = await cuerpo(request, esquema);
    const ip = ipDeRequest(request);
    const usuario = await prisma.usuarioAdmin.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!usuario || !usuario.activo) {
      throw new AppError('NO_AUTORIZADO', 'Correo o contraseña incorrectos.');
    }
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > new Date()) {
      throw new AppError('SIN_PERMISO', 'Cuenta bloqueada temporalmente. Intenta más tarde.');
    }

    const valido = await verificarContrasena(usuario.passwordHash, password);
    if (!valido) {
      const intentos = usuario.intentosFallidos + 1;
      const bloqueadoHasta = intentos >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await prisma.usuarioAdmin.update({
        where: { id: usuario.id },
        data: { intentosFallidos: intentos, bloqueadoHasta },
      });
      await registrarAuditoria({
        usuarioId: usuario.id,
        accion: 'LOGIN_FALLIDO',
        entidad: 'USUARIO_ADMIN',
        entidadId: String(usuario.id),
        ip,
      });
      throw new AppError(
        'NO_AUTORIZADO',
        bloqueadoHasta
          ? 'Cuenta bloqueada 15 minutos por intentos fallidos.'
          : 'Correo o contraseña incorrectos.',
      );
    }

    await prisma.usuarioAdmin.update({
      where: { id: usuario.id },
      data: { intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() },
    });
    await registrarAuditoria({
      usuarioId: usuario.id,
      accion: 'LOGIN',
      entidad: 'USUARIO_ADMIN',
      entidadId: String(usuario.id),
      ip,
    });
    const token = await crearToken({
      sub: String(usuario.id),
      rol: usuario.rol,
      nombre: usuario.nombre,
      email: usuario.email,
      version: usuario.tokenVersion,
    });
    await establecerCookieSesion(token);
    return NextResponse.json({ ok: true, rol: usuario.rol, nombre: usuario.nombre });
  } catch (error) {
    return respuestaError(error);
  }
}
