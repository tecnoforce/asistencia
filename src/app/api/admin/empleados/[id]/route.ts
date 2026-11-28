import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol, requerirSesion } from '@/lib/auth';
import { cuerpo, ipDeRequest, respuestaError, validarOrigin } from '@/lib/http';
import { actualizarEmpleado, detalleEmpleadoSeguro } from '@/lib/servicios/empleados';
import { empleadoSchema } from '@/lib/validacion';

type Contexto = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Contexto) {
  try {
    const sesion = await requerirSesion();
    const { id } = await params;
    const revelarSensible = sesion.rol !== 'CONSULTA';
    const empleado = await detalleEmpleadoSeguro(Number(id), revelarSensible);
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'LECTURA_EMPLEADO',
      entidad: 'EMPLEADO',
      entidadId: id,
      detalle: { revelarSensible },
      ip: ipDeRequest(request),
    });
    return NextResponse.json(empleado);
  } catch (error) {
    return respuestaError(error);
  }
}

export async function PUT(request: Request, { params }: Contexto) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const { id } = await params;
    const datos = (await cuerpo(request, empleadoSchema)) as Record<string, string | number | null>;
    const empleado = await actualizarEmpleado(Number(id), datos);
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'EDITAR_EMPLEADO',
      entidad: 'EMPLEADO',
      entidadId: id,
      detalle: { numeroEmpleado: empleado.numeroEmpleado },
      ip: ipDeRequest(request),
    });
    return NextResponse.json(empleado);
  } catch (error) {
    return respuestaError(error);
  }
}
