import { NextResponse } from 'next/server';
import { registrarAuditoria } from '@/lib/auditoria';
import { requerirRol, requerirSesion } from '@/lib/auth';
import { cuerpo, ipDeRequest, paginacion, respuestaError, validarOrigin } from '@/lib/http';
import { crearEmpleado, listarEmpleados, sanitizarEmpleado } from '@/lib/servicios/empleados';
import { empleadoSchema } from '@/lib/validacion';

export async function GET(request: Request) {
  try {
    const sesion = await requerirSesion();
    const p = new URL(request.url).searchParams;
    const { pagina, tamano } = paginacion(p);
    const cuadrante = p.get('cuadrante') ? Number(p.get('cuadrante')) : undefined;
    const resultado = await listarEmpleados({
      q: p.get('q') ?? undefined,
      estatus: (p.get('estatus') as 'ACTIVO' | 'BAJA' | null) ?? undefined,
      cuadrante: Number.isFinite(cuadrante) ? cuadrante : undefined,
      puesto: p.get('puesto') ?? undefined,
      direccionArea: p.get('direccionArea') ?? undefined,
      municipio: p.get('municipio') ?? undefined,
      pagina,
      tamano,
    });
    const revelar = sesion.rol === 'ADMIN' || sesion.rol === 'RH';
    return NextResponse.json({
      ...resultado,
      datos: resultado.datos.map((empleado) =>
        sanitizarEmpleado(empleado as unknown as Record<string, unknown>, revelar),
      ),
    });
  } catch (error) {
    return respuestaError(error);
  }
}

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const datos = (await cuerpo(request, empleadoSchema)) as Record<string, string | number | null>;
    const empleado = await crearEmpleado(datos);
    await registrarAuditoria({
      usuarioId: Number(sesion.sub),
      accion: 'ALTA_EMPLEADO',
      entidad: 'EMPLEADO',
      entidadId: String(empleado.id),
      detalle: { numeroEmpleado: empleado.numeroEmpleado, nombre: empleado.nombreCompleto },
      ip: ipDeRequest(request),
    });
    return NextResponse.json(empleado, { status: 201 });
  } catch (error) {
    return respuestaError(error);
  }
}
