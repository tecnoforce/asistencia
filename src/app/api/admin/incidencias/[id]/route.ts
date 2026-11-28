import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { incidenciaEdicionSchema } from '@/lib/validacion';

type Contexto = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const datos = await cuerpo(request, incidenciaEdicionSchema);
    const registro = await prisma.incidencia.update({
      where: { id: Number(id) },
      data: {
        tipo: datos.tipo,
        fechaInicio: new Date(`${datos.fechaInicio}T00:00:00.000Z`),
        fechaFin: new Date(`${datos.fechaFin}T00:00:00.000Z`),
        nota: datos.nota ?? null,
      },
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'EDITAR_INCIDENCIA',
      entidad: 'INCIDENCIA',
      entidadId: id,
      detalle: datos,
      ip: ipDeRequest(request),
    });
    return NextResponse.json(registro);
  } catch (error) {
    return respuestaError(error);
  }
}
