import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { hashContrasena, requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { usuarioSchema } from '@/lib/validacion';

export async function GET() {
  try {
    await requerirRol('ADMIN');
    const datos = await prisma.usuarioAdmin.findMany({
      orderBy: { email: 'asc' },
      select: { id: true, email: true, nombre: true, rol: true, activo: true, ultimoAcceso: true },
    });
    return NextResponse.json({ datos });
  } catch (error) {
    return respuestaError(error);
  }
}

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const datos = await cuerpo(request, usuarioSchema);
    if (!datos.password) {
      return NextResponse.json(
        { ok: false, codigo: 'VALIDACION', mensaje: 'La contraseña es obligatoria.' },
        { status: 400 },
      );
    }
    const usuario = await prisma.usuarioAdmin.create({
      data: {
        email: datos.email.toLowerCase(),
        nombre: datos.nombre,
        rol: datos.rol,
        activo: datos.activo ?? true,
        passwordHash: await hashContrasena(datos.password),
      },
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'ALTA_USUARIO',
      entidad: 'USUARIO_ADMIN',
      entidadId: String(usuario.id),
      detalle: { email: usuario.email, rol: usuario.rol },
      ip: ipDeRequest(request),
    });
    return NextResponse.json(
      { id: usuario.id, email: usuario.email, nombre: usuario.nombre, rol: usuario.rol },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { ok: false, codigo: 'VALIDACION', mensaje: 'Ese correo ya está registrado.' },
        { status: 400 },
      );
    }
    return respuestaError(error);
  }
}
