import { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import type { Celda } from '../excel/exportar';
import { AppError } from '../errores';
import type { EstadoCeldaReporte, EstadoReporte } from '../tipos-reporte';
import { obtenerConfiguracion } from '../config';
import { prisma } from '../db';
import {
  esDiaHabil,
  esRetardo,
  fechaDeBD,
  formatearFechaMX,
  formatearHoraMX,
  minutosDeRetardo,
} from '../tiempo';

export interface FiltrosReporte {
  fechaInicio: string;
  fechaFin: string;
  empleadoId?: number;
  cuadrante?: number;
  puesto?: string;
  municipio?: string;
}

export interface ResultadoReporte {
  nombre: string;
  encabezados: string[];
  filas: Celda[][];
  /** Paralelo a `filas`: permite resaltar retardos y faltas sin alterar los datos exportables. */
  estados?: EstadoReporte[];
  /** Paralelo a `filas[c]`: usado por la matriz R5 para resaltar celdas `R`/`F`. */
  celdas?: EstadoCeldaReporte[][];
}

function validarRango(filtros: FiltrosReporte) {
  const inicio = DateTime.fromISO(filtros.fechaInicio, { zone: 'utc' });
  const fin = DateTime.fromISO(filtros.fechaFin, { zone: 'utc' });
  if (!inicio.isValid || !fin.isValid || fin < inicio) {
    throw new AppError('VALIDACION', 'El rango de fechas no es válido.');
  }
  if (fin.diff(inicio, 'days').days + 1 > 366) {
    throw new AppError('VALIDACION', 'El rango máximo es de 366 días.');
  }
}

async function empleadosFiltrados(filtros: FiltrosReporte) {
  return prisma.empleado.findMany({
    where: {
      ...(filtros.empleadoId ? { id: filtros.empleadoId } : {}),
      ...(filtros.cuadrante ? { cuadrante: filtros.cuadrante } : {}),
      ...(filtros.puesto ? { puesto: { contains: filtros.puesto, mode: 'insensitive' } } : {}),
      ...(filtros.municipio ? { municipio: { contains: filtros.municipio, mode: 'insensitive' } } : {}),
    },
    orderBy: { nombreCompleto: 'asc' },
  });
}

async function diasInhabiles(): Promise<Date[]> {
  return prisma.diaInhabil.findMany({ select: { fecha: true } }).then((f) => f.map((d) => d.fecha));
}

async function faltasEnRango(filtros: FiltrosReporte) {
  const config = await obtenerConfiguracion();
  const filas = await prisma.$queryRaw<
    { id: number; numero_empleado: string; nombre_completo: string; fecha: Date | string }[]
  >(Prisma.sql`
    SELECT e.id, e.numero_empleado, e.nombre_completo, d::date AS fecha
    FROM empleados e
    CROSS JOIN generate_series(${filtros.fechaInicio}::date, ${filtros.fechaFin}::date, interval '1 day') AS d
    LEFT JOIN asistencias a ON a.empleado_id = e.id AND a.fecha = d::date
    WHERE e.estatus = 'ACTIVO'
      AND a.id IS NULL
      AND EXTRACT(ISODOW FROM d)::int = ANY(${config.diasLaborales}::int[])
      AND d::date >= COALESCE(e.fecha_contratacion, DATE '1900-01-01')
      AND d::date <= COALESCE(e.fecha_baja, DATE '2099-12-31')
      AND d::date NOT IN (SELECT fecha FROM dias_inhabiles)
      AND NOT EXISTS (
        SELECT 1 FROM incidencias i
        WHERE i.empleado_id = e.id AND d::date BETWEEN i.fecha_inicio AND i.fecha_fin
      )
    ORDER BY e.nombre_completo, fecha
  `);
  return filas;
}

function fechasEntre(inicio: string, fin: string): string[] {
  const resultado: string[] = [];
  let actual = DateTime.fromISO(inicio, { zone: 'utc' });
  const final = DateTime.fromISO(fin, { zone: 'utc' });
  while (actual <= final) {
    resultado.push(actual.toISODate()!);
    actual = actual.plus({ days: 1 });
  }
  return resultado;
}

export async function generarReporte(tipo: string, filtros: FiltrosReporte): Promise<ResultadoReporte> {
  validarRango(filtros);
  const config = await obtenerConfiguracion();
  const empleados = await empleadosFiltrados(filtros);
  const ids = empleados.map((e) => e.id);
  const inicio = new Date(`${filtros.fechaInicio}T00:00:00.000Z`);
  const fin = new Date(`${filtros.fechaFin}T00:00:00.000Z`);

  switch (tipo) {
    case 'r1': {
      const registros = await prisma.asistencia.findMany({
        where: {
          fecha: { gte: inicio, lte: fin },
          ...(ids.length ? { empleadoId: { in: ids } } : {}),
        },
        include: { empleado: true },
        orderBy: [{ fecha: 'asc' }, { empleado: { nombreCompleto: 'asc' } }],
      });
      return {
        nombre: 'asistencias_por_rango',
        encabezados: ['Fecha', 'Hora', 'Número', 'Nombre', 'Puesto', 'Cuadrante', 'Origen', 'Estatus'],
        filas: registros.map((a) => [
          formatearFechaMX(a.fecha),
          formatearHoraMX(a.hora),
          a.empleado.numeroEmpleado,
          a.empleado.nombreCompleto,
          a.empleado.puesto ?? '',
          a.empleado.cuadrante ?? '',
          a.origen,
          esRetardo(a.hora, config) ? 'Retardo' : 'A tiempo',
        ]),
        estados: registros.map((a): EstadoReporte => (esRetardo(a.hora, config) ? 'retardo' : 'normal')),
      };
    }
    case 'r2': {
      const [asistencias, faltas] = await Promise.all([
        prisma.asistencia.findMany({
          where: { fecha: { gte: inicio, lte: fin }, ...(ids.length ? { empleadoId: { in: ids } } : {}) },
          select: { empleadoId: true, hora: true, fecha: true },
        }),
        faltasEnRango(filtros),
      ]);
      const dias = fechasEntre(filtros.fechaInicio, filtros.fechaFin);
      const inhabiles = await diasInhabiles();
      const porEmpleado = new Map<number, { asistencias: number; retardos: number }>();
      const faltasPorEmpleado = new Map<number, number>();
      for (const a of asistencias) {
        const actual = porEmpleado.get(a.empleadoId) ?? { asistencias: 0, retardos: 0 };
        actual.asistencias += 1;
        if (esRetardo(a.hora, config)) actual.retardos += 1;
        porEmpleado.set(a.empleadoId, actual);
      }
      for (const f of faltas) faltasPorEmpleado.set(f.id, (faltasPorEmpleado.get(f.id) ?? 0) + 1);
      return {
        nombre: 'resumen_por_empleado',
        encabezados: ['Número', 'Nombre', 'Días hábiles', 'Asistencias', 'Retardos', 'Faltas', '% asistencia'],
        filas: empleados.map((e) => {
          const habitiles = dias.filter((d) => esDiaHabil(new Date(`${d}T00:00:00.000Z`), config, inhabiles)).length;
          const a = porEmpleado.get(e.id) ?? { asistencias: 0, retardos: 0 };
          const porcentaje = habitiles ? Math.round((a.asistencias / habitiles) * 100) : 0;
          return [e.numeroEmpleado, e.nombreCompleto, habitiles, a.asistencias, a.retardos, faltasPorEmpleado.get(e.id) ?? 0, `${porcentaje}%`];
        }),
        estados: empleados.map((): EstadoReporte => 'normal'),
      };
    }
    case 'r3': {
      const faltas = await faltasEnRango(filtros);
      const filas = faltas
        .filter((f) => (ids.length ? ids.includes(f.id) : true))
        .map((f) => [f.numero_empleado, f.nombre_completo, formatearFechaMX(f.fecha)]);
      return {
        nombre: 'faltas_por_rango',
        encabezados: ['Número', 'Nombre', 'Fecha'],
        filas,
        estados: filas.map((): EstadoReporte => 'falta'),
      };
    }
    case 'r4': {
      const registros = await prisma.asistencia.findMany({
        where: { fecha: { gte: inicio, lte: fin }, ...(ids.length ? { empleadoId: { in: ids } } : {}) },
        include: { empleado: true },
        orderBy: [{ fecha: 'asc' }],
      });
      const retardos = registros.filter((a) => esRetardo(a.hora, config));
      return {
        nombre: 'retardos_por_rango',
        encabezados: ['Número', 'Nombre', 'Fecha', 'Hora', 'Minutos de retardo'],
        filas: retardos.map((a) => [
          a.empleado.numeroEmpleado,
          a.empleado.nombreCompleto,
          formatearFechaMX(a.fecha),
          formatearHoraMX(a.hora),
          minutosDeRetardo(a.hora, config),
        ]),
        estados: retardos.map((): EstadoReporte => 'retardo'),
      };
    }
    case 'r5': {
      const [asistencias, incidencias, inhabiles] = await Promise.all([
        prisma.asistencia.findMany({
          where: { fecha: { gte: inicio, lte: fin }, ...(ids.length ? { empleadoId: { in: ids } } : {}) },
          select: { empleadoId: true, fecha: true, hora: true },
        }),
        prisma.incidencia.findMany({
          where: {
            fechaFin: { gte: inicio },
            fechaInicio: { lte: fin },
            ...(ids.length ? { empleadoId: { in: ids } } : {}),
          },
        }),
        diasInhabiles(),
      ]);
      const asistenciaPorDia = new Map(asistencias.map((a) => [`${a.empleadoId}-${fechaDeBD(a.fecha)}`, a]));
      const dias = fechasEntre(filtros.fechaInicio, filtros.fechaFin);
      const filas: Celda[][] = empleados.map((e) => [
        e.numeroEmpleado,
        e.nombreCompleto,
        ...dias.map((d) => {
          if (!esDiaHabil(new Date(`${d}T00:00:00.000Z`), config, inhabiles)) return '—';
          const asistencia = asistenciaPorDia.get(`${e.id}-${d}`);
          if (asistencia) return esRetardo(asistencia.hora, config) ? 'R' : '✔';
          const justificado = incidencias.some(
            (i) => i.empleadoId === e.id && d >= fechaDeBD(i.fechaInicio) && d <= fechaDeBD(i.fechaFin),
          );
          return justificado ? 'J' : 'F';
        }),
      ]);
      const celdas: EstadoCeldaReporte[][] = filas.map((fila) =>
        fila.map((valor, indice): EstadoCeldaReporte => {
          if (indice < 2) return 'normal';
          if (valor === 'R') return 'retardo';
          if (valor === 'F') return 'falta';
          return 'normal';
        }),
      );
      return {
        nombre: 'matriz_asistencia',
        encabezados: ['Número', 'Nombre', ...dias.map((d) => formatearFechaMX(d))],
        filas,
        celdas,
      };
    }
    case 'r6': {
      const registros = await prisma.asistencia.findMany({
        where: { fecha: { gte: inicio, lte: fin }, ...(ids.length ? { empleadoId: { in: ids } } : {}) },
        include: { empleado: true },
      });
      const dias = fechasEntre(filtros.fechaInicio, filtros.fechaFin);
      const inhabiles = await diasInhabiles();
      const habitiles = dias.filter((d) => esDiaHabil(new Date(`${d}T00:00:00.000Z`), config, inhabiles)).length;
      const grupos = new Map<string, { total: number; retardos: number }>();
      for (const a of registros) {
        const clave = `${a.empleado.cuadrante ?? 'Sin cuadrante'}|${a.empleado.puesto ?? 'Sin puesto'}`;
        const actual = grupos.get(clave) ?? { total: 0, retardos: 0 };
        actual.total += 1;
        if (esRetardo(a.hora, config)) actual.retardos += 1;
        grupos.set(clave, actual);
      }
      const filas: Celda[][] = [...grupos.entries()].map(([clave, datos]) => {
        const [cuadrante, puesto] = clave.split('|');
        const empleadosDelGrupo = empleados.filter(
          (e) => String(e.cuadrante ?? 'Sin cuadrante') === cuadrante && (e.puesto ?? 'Sin puesto') === puesto,
        ).length;
        return [cuadrante, puesto, empleadosDelGrupo, habitiles, datos.total, datos.retardos, `${habitiles ? Math.round((datos.total / (habitiles * Math.max(1, empleadosDelGrupo))) * 100) : 0}%`];
      });
      return {
        nombre: 'asistencia_por_cuadrante',
        encabezados: ['Cuadrante', 'Puesto', 'Empleados', 'Días hábiles', 'Asistencias', 'Retardos', '% asistencia'],
        filas,
        estados: filas.map((): EstadoReporte => 'normal'),
      };
    }
    case 'r7': {
      const hoy = new Date(`${DateTime.now().setZone('America/Mexico_City').toISODate()}T00:00:00.000Z`);
      const registros = await prisma.asistencia.findMany({
        where: { fecha: hoy, ...(ids.length ? { empleadoId: { in: ids } } : {}) },
        include: { empleado: true },
        orderBy: { hora: 'asc' },
      });
      const registrados = new Map(registros.map((a) => [a.empleadoId, a]));
      return {
        nombre: 'asistencia_del_dia',
        encabezados: ['Número', 'Nombre', 'Cuadrante', 'Estatus', 'Hora'],
        filas: empleados.map((e) => {
          const a = registrados.get(e.id);
          return [e.numeroEmpleado, e.nombreCompleto, e.cuadrante ?? '', a ? (esRetardo(a.hora, config) ? 'Retardo' : 'A tiempo') : 'Falta', a ? formatearHoraMX(a.hora) : '—'];
        }),
        estados: empleados.map((e): EstadoReporte => {
          const a = registrados.get(e.id);
          if (!a) return 'falta';
          return esRetardo(a.hora, config) ? 'retardo' : 'normal';
        }),
      };
    }
    default:
      throw new AppError('NO_ENCONTRADO', 'Tipo de reporte desconocido.');
  }
}

export async function datosDashboard() {
  const config = await obtenerConfiguracion();
  const hoy = new Date(`${DateTime.now().setZone('America/Mexico_City').toISODate()}T00:00:00.000Z`);
  const [activos, asistenciasHoy, faltantes, retardos, ultimos14, porCuadrante, ultimaImportacion] =
    await Promise.all([
      prisma.empleado.count({ where: { estatus: 'ACTIVO' } }),
      prisma.asistencia.count({ where: { fecha: hoy } }),
      prisma.empleado.findMany({
        where: { estatus: 'ACTIVO', asistencias: { none: { fecha: hoy } } },
        select: { numeroEmpleado: true, nombreCompleto: true, cuadrante: true },
        orderBy: { nombreCompleto: 'asc' },
        take: 10,
      }),
      prisma.asistencia.findMany({ where: { fecha: hoy }, select: { hora: true } }),
      prisma.asistencia.findMany({
        where: { fecha: { gte: new Date(hoy.getTime() - 13 * 86400000), lte: hoy } },
        select: { fecha: true },
      }),
      prisma.asistencia.findMany({
        where: { fecha: hoy },
        select: { empleado: { select: { cuadrante: true } } },
      }),
      prisma.importacion.findFirst({ orderBy: { createdAt: 'desc' }, select: { nombreArchivo: true, insertados: true, createdAt: true, estado: true } }),
    ]);

  const serie = new Map<string, number>();
  for (let i = 13; i >= 0; i -= 1) {
    const dia = fechaDeBD(new Date(hoy.getTime() - i * 86400000));
    serie.set(dia, 0);
  }
  for (const a of ultimos14) {
    const dia = fechaDeBD(a.fecha);
    serie.set(dia, (serie.get(dia) ?? 0) + 1);
  }
  const cuadrantes = new Map<string, number>();
  for (const a of porCuadrante) {
    const clave = String(a.empleado.cuadrante ?? 'Sin cuadrante');
    cuadrantes.set(clave, (cuadrantes.get(clave) ?? 0) + 1);
  }

  return {
    activos,
    asistenciasHoy,
    porcentaje: activos ? Math.round((asistenciasHoy / activos) * 100) : 0,
    retardosHoy: retardos.filter((a) => esRetardo(a.hora, config)).length,
    faltantes,
    serie14: [...serie.entries()].map(([fecha, total]) => ({ fecha, total })),
    porCuadrante: [...cuadrantes.entries()].map(([cuadrante, total]) => ({ cuadrante, total })),
    ultimaImportacion,
  };
}
