import { NextResponse } from 'next/server';
import { z } from 'zod';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol } from '@/lib/auth';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { cambiarEstatus } from '@/lib/servicios/empleados';

const esquema = z.object({
  estatus: z.enum(['ACTIVO', 'BAJA']),
  fechaBaja: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  motivo: z.string().trim().max(300).optional().nullable(),
});

type Contexto = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const datos = await cuerpo(request, esquema);
    const empleado = await cambiarEstatus(
      Number(id),
      datos.estatus,
      datos.fechaBaja,
      datos.motivo,
      Number(sesion.sub),
    );
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: datos.estatus === 'BAJA' ? 'BAJA_EMPLEADO' : 'REACTIVAR_EMPLEADO',
      entidad: 'EMPLEADO',
      entidadId: id,
      detalle: { estatus: datos.estatus, fechaBaja: empleado.fechaBaja, motivo: datos.motivo ?? null },
      ip: ipDeRequest(request),
    });
    return NextResponse.json({ ok: true, estatus: empleado.estatus });
  } catch (error) {
    return respuestaError(error);
  }
}
