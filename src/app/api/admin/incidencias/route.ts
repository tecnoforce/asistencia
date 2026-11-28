import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AppError } from '@/lib/errores';
import { cuerpo, ipDeRequest, paginacion, respuestaError, validarOrigin } from '@/lib/http';
import { incidenciaSchema } from '@/lib/validacion';

export async function GET(request: Request) {
  try {
    await requerirRol('ADMIN', 'RH');
    const p = new URL(request.url).searchParams;
    const { pagina, tamano } = paginacion(p);
    const [datos, total] = await Promise.all([
      prisma.incidencia.findMany({
        include: { empleado: { select: { numeroEmpleado: true, nombreCompleto: true } } },
        orderBy: { fechaInicio: 'desc' },
        skip: (pagina - 1) * tamano,
        take: tamano,
      }),
      prisma.incidencia.count(),
    ]);
    return NextResponse.json({ datos, total, pagina, tamano });
  } catch (error) {
    return respuestaError(error);
  }
}

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const datos = await cuerpo(request, incidenciaSchema);
    const empleado = await prisma.empleado.findUnique({
      where: { id: datos.empleadoId },
      select: { id: true },
    });
    if (!empleado) {
      throw new AppError('NO_ENCONTRADO', 'El empleado indicado no existe.');
    }
    const registro = await prisma.incidencia.create({
      data: {
        empleadoId: datos.empleadoId,
        tipo: datos.tipo,
        fechaInicio: new Date(`${datos.fechaInicio}T00:00:00.000Z`),
        fechaFin: new Date(`${datos.fechaFin}T00:00:00.000Z`),
        nota: datos.nota ?? null,
      },
    });
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'ALTA_INCIDENCIA',
      entidad: 'INCIDENCIA',
      entidadId: String(registro.id),
      detalle: datos,
      ip: ipDeRequest(request),
    });
    return NextResponse.json(registro, { status: 201 });
  } catch (error) {
    return respuestaError(error);
  }
}
