import { Prisma } from '@prisma/client';
import { registrarAuditoria } from '../auditoria';
import { obtenerConfiguracion } from '../config';
import { prisma } from '../db';
import { AppError } from '../errores';
import { esRetardo, formatearHoraMX } from '../tiempo';

export interface FiltrosAsistencia {
  fechaInicio?: string;
  fechaFin?: string;
  empleadoId?: number;
  cuadrante?: number;
  puesto?: string;
  origen?: 'KIOSCO' | 'MANUAL';
  soloRetardos?: boolean;
  pagina: number;
  tamano: number;
}

export async function consultarAsistencias(filtros: FiltrosAsistencia) {
  const config = await obtenerConfiguracion();
  const donde: Prisma.AsistenciaWhereInput = {
    ...(filtros.fechaInicio || filtros.fechaFin
      ? {
          fecha: {
            ...(filtros.fechaInicio ? { gte: new Date(`${filtros.fechaInicio}T00:00:00.000Z`) } : {}),
            ...(filtros.fechaFin ? { lte: new Date(`${filtros.fechaFin}T00:00:00.000Z`) } : {}),
          },
        }
      : {}),
    ...(filtros.empleadoId ? { empleadoId: filtros.empleadoId } : {}),
    ...(filtros.origen ? { origen: filtros.origen } : {}),
    ...(filtros.cuadrante || filtros.puesto
      ? {
          empleado: {
            ...(filtros.cuadrante ? { cuadrante: filtros.cuadrante } : {}),
            ...(filtros.puesto ? { puesto: { contains: filtros.puesto, mode: 'insensitive' as const } } : {}),
          },
        }
      : {}),
  };
  const registros = await prisma.asistencia.findMany({
    where: donde,
    include: { empleado: true, creadoPor: { select: { nombre: true } } },
    orderBy: [{ fecha: 'desc' }, { hora: 'desc' }],
  });
  const filtrados = filtros.soloRetardos
    ? registros.filter((a) => esRetardo(a.hora, config))
    : registros;
  return {
    datos: filtrados.slice((filtros.pagina - 1) * filtros.tamano, filtros.pagina * filtros.tamano),
    total: filtrados.length,
    pagina: filtros.pagina,
    tamano: filtros.tamano,
  };
}

export async function registrarManual(
  datos: { empleadoId: number; fecha: string; hora: string; motivo: string },
  usuario: { id: number; nombre: string },
  ip: string | null,
) {
  const empleado = await prisma.empleado.findUnique({ where: { id: datos.empleadoId } });
  if (!empleado) throw new AppError('NO_ENCONTRADO', 'Empleado no encontrado.');
  if (empleado.estatus !== 'ACTIVO') {
    throw new AppError('EMPLEADO_INACTIVO', 'El empleado no está activo.');
  }
  const fecha = new Date(`${datos.fecha}T00:00:00.000Z`);
  const horaTexto = datos.hora.length === 5 ? `${datos.hora}:00` : datos.hora;
  const hora = new Date(`1970-01-01T${horaTexto}.000Z`);
  try {
    const registro = await prisma.asistencia.create({
      data: {
        empleadoId: datos.empleadoId,
        fecha,
        hora,
        origen: 'MANUAL',
        observacion: datos.motivo,
        creadoPorId: usuario.id,
        ipOrigen: ip,
      },
    });
    await registrarAuditoria({
      usuarioId: usuario.id,
      accion: 'ASISTENCIA_MANUAL',
      entidad: 'ASISTENCIA',
      entidadId: String(registro.id),
      detalle: { empleadoId: datos.empleadoId, fecha: datos.fecha, hora: datos.hora, motivo: datos.motivo } as Prisma.InputJsonValue,
      ip,
    });
    return registro;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError('YA_REGISTRADA', 'Ya existe una asistencia para ese empleado en la fecha.');
    }
    throw error;
  }
}

export async function corregirHora(
  id: number,
  datos: { hora: string; motivo: string },
  usuario: { id: number; nombre: string },
  ip: string | null,
) {
  const anterior = await prisma.asistencia.findUnique({ where: { id } });
  if (!anterior) throw new AppError('NO_ENCONTRADO', 'Asistencia no encontrada.');
  const horaAnterior = formatearHoraMX(anterior.hora);
  const actualizado = await prisma.asistencia.update({
    where: { id },
    data: {
      hora: new Date(`1970-01-01T${datos.hora.padEnd(8, '0')}.000Z`),
      observacion: datos.motivo,
    },
  });
  await registrarAuditoria({
    usuarioId: usuario.id,
    accion: 'CORREGIR_ASISTENCIA',
    entidad: 'ASISTENCIA',
    entidadId: String(id),
    detalle: { horaAnterior, horaNueva: datos.hora, motivo: datos.motivo } as Prisma.InputJsonValue,
    ip,
  });
  return actualizado;
}

export async function eliminarAsistencia(
  id: number,
  motivo: string,
  usuario: { id: number; nombre: string },
  ip: string | null,
) {
  const anterior = await prisma.asistencia.findUnique({
    where: { id },
    include: { empleado: { select: { numeroEmpleado: true, nombreCompleto: true } } },
  });
  if (!anterior) throw new AppError('NO_ENCONTRADO', 'Asistencia no encontrada.');
  await prisma.asistencia.delete({ where: { id } });
  await registrarAuditoria({
    usuarioId: usuario.id,
    accion: 'ELIMINAR_ASISTENCIA',
    entidad: 'ASISTENCIA',
    entidadId: String(id),
    detalle: {
      motivo,
      registro: {
        empleado: anterior.empleado.numeroEmpleado,
        nombre: anterior.empleado.nombreCompleto,
        fecha: anterior.fecha.toISOString().substring(0, 10),
        hora: formatearHoraMX(anterior.hora),
      },
    } as Prisma.InputJsonValue,
    ip,
  });
  return { ok: true };
}
