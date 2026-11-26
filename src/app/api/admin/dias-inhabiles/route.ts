import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { diaInhabilSchema } from '@/lib/validacion';

export async function GET() {
  try {
    await requerirRol('ADMIN');
    const datos = await prisma.diaInhabil.findMany({ orderBy: { fecha: 'asc' } });
    return NextResponse.json({ datos });
  } catch (error) {
    return respuestaError(error);
  }
}

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const datos = await cuerpo(request, diaInhabilSchema);
    const registro = await prisma.diaInhabil.create({
      data: { fecha: new Date(`${datos.fecha}T00:00:00.000Z`), descripcion: datos.descripcion },
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'ALTA_DIA_INHABIL',
      entidad: 'DIA_INHABIL',
      entidadId: String(registro.id),
      detalle: datos,
      ip: ipDeRequest(request),
    });
    return NextResponse.json(registro, { status: 201 });
  } catch (error) {
    return respuestaError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN');
    const id = Number(new URL(request.url).searchParams.get('id'));
    await prisma.diaInhabil.delete({ where: { id } });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'BAJA_DIA_INHABIL',
      entidad: 'DIA_INHABIL',
      entidadId: String(id),
      ip: ipDeRequest(request),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return respuestaError(error);
  }
}
