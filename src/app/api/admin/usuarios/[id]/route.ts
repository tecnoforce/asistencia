import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { registrarAuditoria } from '@/lib/auditoria';
import { hashContrasena, requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';

const esquema = z.object({
  email: z.string().trim().email().max(150).optional(),
  nombre: z.string().trim().min(2).max(120).optional(),
  rol: z.enum(['ADMIN', 'RH', 'CONSULTA']).optional(),
  activo: z.boolean().optional(),
  password: z.string().min(10).optional(),
});

type Contexto = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const { id } = await params;
    const datos = await cuerpo(request, esquema);
    const usuario = await prisma.usuarioAdmin.update({
      where: { id: Number(id) },
      data: {
        ...(datos.email ? { email: datos.email.toLowerCase() } : {}),
        ...(datos.nombre ? { nombre: datos.nombre } : {}),
        ...(datos.rol ? { rol: datos.rol } : {}),
        ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
        ...(datos.password ? { passwordHash: await hashContrasena(datos.password) } : {}),
        ...(datos.rol || datos.activo !== undefined || datos.password
          ? { tokenVersion: { increment: 1 } }
          : {}),
      },
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'EDITAR_USUARIO',
      entidad: 'USUARIO_ADMIN',
      entidadId: id,
      detalle: {
        email: usuario.email,
        rol: usuario.rol,
        activo: usuario.activo,
        passwordCambiada: Boolean(datos.password),
      },
      ip: ipDeRequest(request),
    });
    return NextResponse.json({
      ok: true,
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
      activo: usuario.activo,
    });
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
