import type { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { AppError } from '../errores';
import { prisma } from '../db';
import { fechaDeBD } from '../tiempo';

export interface FiltrosEmpleados {
  q?: string;
  estatus?: 'ACTIVO' | 'BAJA';
  cuadrante?: number;
  puesto?: string;
  direccionArea?: string;
  municipio?: string;
  pagina: number;
  tamano: number;
}

export type DatosEmpleado = Record<string, string | number | null>;

function aFecha(valor: string | null | undefined): Date | null {
  return valor ? new Date(`${valor}T00:00:00.000Z`) : null;
}

function whereDeFiltros(filtros: FiltrosEmpleados): Prisma.EmpleadoWhereInput {
  return {
    ...(filtros.estatus ? { estatus: filtros.estatus } : {}),
    ...(filtros.cuadrante ? { cuadrante: filtros.cuadrante } : {}),
    ...(filtros.puesto ? { puesto: filtros.puesto } : {}),
    ...(filtros.direccionArea ? { direccionArea: filtros.direccionArea } : {}),
    ...(filtros.municipio ? { municipio: { contains: filtros.municipio, mode: 'insensitive' as const } } : {}),
    ...(filtros.q
      ? {
          OR: [
            { numeroEmpleado: { contains: filtros.q } },
            { nombreCompleto: { contains: filtros.q, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };
}

export async function listarEmpleados(filtros: FiltrosEmpleados) {
  const where = whereDeFiltros(filtros);
  const [datos, total] = await Promise.all([
    prisma.empleado.findMany({
      where,
      orderBy: { nombreCompleto: 'asc' },
      skip: (filtros.pagina - 1) * filtros.tamano,
      take: filtros.tamano,
    }),
    prisma.empleado.count({ where }),
  ]);
  return { datos, total, pagina: filtros.pagina, tamano: filtros.tamano };
}

/** Valores distintos existentes en el catálogo para poblar los filtros de la barra. */
export async function opcionesFiltrosEmpleados() {
  const [puestos, areas, cuadrantes] = await Promise.all([
    prisma.empleado.findMany({
      where: { puesto: { not: null } },
      select: { puesto: true },
      distinct: ['puesto'],
      orderBy: { puesto: 'asc' },
    }),
    prisma.empleado.findMany({
      where: { direccionArea: { not: null } },
      select: { direccionArea: true },
      distinct: ['direccionArea'],
      orderBy: { direccionArea: 'asc' },
    }),
    prisma.empleado.findMany({
      where: { cuadrante: { not: null } },
      select: { cuadrante: true },
      distinct: ['cuadrante'],
      orderBy: { cuadrante: 'asc' },
    }),
  ]);
  return {
    puestos: puestos.map((p) => p.puesto).filter((valor): valor is string => Boolean(valor)),
    areas: areas.map((a) => a.direccionArea).filter((valor): valor is string => Boolean(valor)),
    cuadrantes: cuadrantes.map((c) => c.cuadrante).filter((valor): valor is number => valor !== null),
  };
}

function normalizarDatos(datos: DatosEmpleado) {
  return {
    numeroEmpleado: String(datos.numeroEmpleado),
    nombreCompleto: String(datos.nombreCompleto),
    puesto: (datos.puesto as string | null) ?? null,
    direccionArea: (datos.direccionArea as string | null) ?? null,
    estado: (datos.estado as string | null) ?? null,
    municipio: (datos.municipio as string | null) ?? null,
    cuadrante: datos.cuadrante === null ? null : Number(datos.cuadrante),
    fechaContratacion: aFecha(datos.fechaContratacion as string | null),
    telefono: (datos.telefono as string | null) ?? null,
    telefonoEmergencia: (datos.telefonoEmergencia as string | null) ?? null,
    correo: (datos.correo as string | null) ?? null,
    rfc: (datos.rfc as string | null) ?? null,
    curp: (datos.curp as string | null) ?? null,
    nss: (datos.nss as string | null) ?? null,
    domicilio: (datos.domicilio as string | null) ?? null,
    codigoPostal: (datos.codigoPostal as string | null) ?? null,
    escolaridad: (datos.escolaridad as string | null) ?? null,
  };
}

function fechaHoy(): Date {
  return new Date(`${DateTime.now().setZone('America/Mexico_City').toISODate()}T00:00:00.000Z`);
}

interface DatosCambioEstatus {
  empleadoId: number;
  estatus: 'ACTIVO' | 'BAJA';
  fecha: Date;
  motivo?: string | null;
  usuarioId?: number | null;
}

/** Cierra el intervalo abierto y abre uno nuevo. La semántica es [fechaDesde, fechaHasta). */
export async function registrarCambioEstatus(
  datos: DatosCambioEstatus,
  tx: Prisma.TransactionClient = prisma,
) {
  await tx.$executeRaw`
    UPDATE empleado_estatus_historial
    SET fecha_hasta = GREATEST(fecha_desde, ${datos.fecha})
    WHERE empleado_id = ${datos.empleadoId} AND fecha_hasta IS NULL
  `;
  await tx.empleadoEstatusHistorial.create({
    data: {
      empleadoId: datos.empleadoId,
      estatus: datos.estatus,
      fechaDesde: datos.fecha,
      motivo: datos.motivo ?? null,
      usuarioId: datos.usuarioId ?? null,
    },
  });
}

export async function crearEmpleado(datos: DatosEmpleado) {
  const normalizados = normalizarDatos(datos);
  const existente = await prisma.empleado.findUnique({
    where: { numeroEmpleado: normalizados.numeroEmpleado },
  });
  if (existente) throw new AppError('CONFLICTO', 'Ya existe un empleado con ese número.');
  if (normalizados.curp) {
    const curp = await prisma.empleado.findUnique({ where: { curp: normalizados.curp } });
    if (curp) throw new AppError('CONFLICTO', 'Ya existe un empleado con esa CURP.');
  }
  return prisma.$transaction(async (tx) => {
    const empleado = await tx.empleado.create({ data: normalizados });
    await registrarCambioEstatus(
      {
        empleadoId: empleado.id,
        estatus: 'ACTIVO',
        fecha: normalizados.fechaContratacion ?? fechaHoy(),
        motivo: 'Alta de empleado',
      },
      tx,
    );
    return empleado;
  });
}

export async function actualizarEmpleado(id: number, datos: DatosEmpleado) {
  const empleado = await prisma.empleado.findUnique({ where: { id } });
  if (!empleado) throw new AppError('NO_ENCONTRADO', 'Empleado no encontrado.');
  const normalizados = normalizarDatos(datos);
  const porNumero = await prisma.empleado.findUnique({
    where: { numeroEmpleado: normalizados.numeroEmpleado },
  });
  if (porNumero && porNumero.id !== id) {
    throw new AppError('CONFLICTO', 'Ya existe un empleado con ese número.');
  }
  if (normalizados.curp) {
    const porCurp = await prisma.empleado.findUnique({ where: { curp: normalizados.curp } });
    if (porCurp && porCurp.id !== id) {
      throw new AppError('CONFLICTO', 'Ya existe un empleado con esa CURP.');
    }
  }
  // El número de empleado es inmutable; se validó arriba pero no se actualiza.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { numeroEmpleado: _numero, ...resto } = normalizados;
  return prisma.empleado.update({ where: { id }, data: resto });
}

export async function cambiarEstatus(
  id: number,
  estatus: 'ACTIVO' | 'BAJA',
  fechaBaja?: string | null,
  motivo?: string | null,
  usuarioId?: number | null,
) {
  const empleado = await prisma.empleado.findUnique({ where: { id } });
  if (!empleado) throw new AppError('NO_ENCONTRADO', 'Empleado no encontrado.');
  const fecha = estatus === 'BAJA' ? aFecha(fechaBaja) ?? fechaHoy() : fechaHoy();
  return prisma.$transaction(async (tx) => {
    await registrarCambioEstatus({ empleadoId: id, estatus, fecha, motivo, usuarioId }, tx);
    return tx.empleado.update({
      where: { id },
      data: {
        estatus,
        // Se conserva por compatibilidad; la fuente de verdad es el historial.
        fechaBaja: estatus === 'BAJA' ? fecha : null,
      },
    });
  });
}

export async function detalleEmpleado(id: number) {
  const empleado = await prisma.empleado.findUnique({
    where: { id },
    include: {
      importacion: { select: { nombreArchivo: true, createdAt: true } },
      incidencias: { orderBy: { fechaInicio: 'desc' }, take: 10 },
    },
  });
  if (!empleado) throw new AppError('NO_ENCONTRADO', 'Empleado no encontrado.');

  const ahora = DateTime.now().setZone('America/Mexico_City');
  const inicio = new Date(`${ahora.startOf('month').toISODate()}T00:00:00.000Z`);
  const fin = new Date(`${ahora.endOf('month').toISODate()}T00:00:00.000Z`);
  const asistencias = await prisma.asistencia.findMany({
    where: { empleadoId: id, fecha: { gte: inicio, lte: fin } },
    orderBy: { fecha: 'asc' },
    select: { fecha: true, hora: true, origen: true },
  });
  return {
    ...empleado,
    asistenciasMes: asistencias.map((a) => ({
      fecha: fechaDeBD(a.fecha),
      hora: a.hora.toISOString().substring(11, 19),
      origen: a.origen,
    })),
  };
}

export async function detalleEmpleadoSeguro(id: number, revelarSensible: boolean) {
  const detalle = await detalleEmpleado(id);
  const { incidencias, importacion, ...empleado } = detalle;
  return {
    ...sanitizarEmpleado(empleado, revelarSensible),
    importacion,
    incidencias,
  };
}

export function enmascarar(valor: string | null): string | null {
  if (!valor || valor.length <= 8) return valor;
  return `${valor.substring(0, 6)}${'•'.repeat(Math.max(2, valor.length - 8))}${valor.substring(valor.length - 2)}`;
}

export function sanitizarEmpleado<T extends Record<string, unknown>>(
  empleado: T,
  revelarSensible: boolean,
): T {
  if (revelarSensible) return empleado;
  return {
    ...empleado,
    curp: enmascarar((empleado.curp as string | null) ?? null),
    rfc: enmascarar((empleado.rfc as string | null) ?? null),
    nss: enmascarar((empleado.nss as string | null) ?? null),
    domicilio: empleado.domicilio ? '••••••••' : null,
    telefono: empleado.telefono ? '••••••••' : null,
    telefonoEmergencia: empleado.telefonoEmergencia ? '••••••••' : null,
  };
}
