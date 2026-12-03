import { Prisma } from '@prisma/client';
import { obtenerConfiguracion, type ConfiguracionSistema } from '../config';
import { prisma } from '../db';
import { AppError } from '../errores';
import { ahoraMX, dentroDeVentana, fechaDeBD, horaDeBD } from '../tiempo';

export interface EmpleadoPublico {
  numeroEmpleado: string;
  nombreCompleto: string;
  puesto: string | null;
  direccionArea: string | null;
  cuadrante: number | null;
  municipio: string | null;
}

export interface ResultadoBusqueda {
  empleado: EmpleadoPublico;
  yaRegistrada: boolean;
  horaRegistro: string | null;
}

const seleccionPublica = {
  numeroEmpleado: true,
  nombreCompleto: true,
  puesto: true,
  direccionArea: true,
  cuadrante: true,
  municipio: true,
} as const;

function asegurarKioscoAbierto(config: ConfiguracionSistema, horaTexto: string) {
  if (!config.kioscoActivo) {
    throw new AppError('KIOSCO_INACTIVO', 'El kiosco está desactivado.');
  }
  if (!dentroDeVentana(horaTexto, config.kioscoHoraInicio, config.kioscoHoraFin)) {
    throw new AppError('FUERA_DE_HORARIO', 'Fuera de la ventana de registro.');
  }
}

async function empleadoActivoPorNumero(numeroEmpleado: string) {
  const empleado = await prisma.empleado.findUnique({
    where: { numeroEmpleado },
    select: { id: true, estatus: true, ...seleccionPublica },
  });
  if (!empleado) throw new AppError('NO_ENCONTRADO', 'No encontramos ese número de empleado.');
  if (empleado.estatus !== 'ACTIVO') {
    throw new AppError('EMPLEADO_INACTIVO', 'Este empleado no está activo.');
  }
  return empleado;
}

export async function buscarParaKiosco(numeroEmpleado: string): Promise<ResultadoBusqueda> {
  const config = await obtenerConfiguracion();
  const ahora = ahoraMX();
  asegurarKioscoAbierto(config, ahora.horaTexto);

  const empleado = await empleadoActivoPorNumero(numeroEmpleado);
  const asistencia = await prisma.asistencia.findUnique({
    where: { uq_asistencia_empleado_fecha: { empleadoId: empleado.id, fecha: ahora.fecha } },
    select: { hora: true },
  });
  const publico = {
    numeroEmpleado: empleado.numeroEmpleado,
    nombreCompleto: empleado.nombreCompleto,
    puesto: empleado.puesto,
    direccionArea: empleado.direccionArea,
    cuadrante: empleado.cuadrante,
    municipio: empleado.municipio,
  };
  return {
    empleado: publico,
    yaRegistrada: Boolean(asistencia),
    horaRegistro: asistencia ? horaDeBD(asistencia.hora) : null,
  };
}

export async function registrarEnKiosco(
  numeroEmpleado: string,
  contexto: { ip: string | null; userAgent: string | null },
) {
  const config = await obtenerConfiguracion();
  const ahora = ahoraMX();
  asegurarKioscoAbierto(config, ahora.horaTexto);

  const empleado = await empleadoActivoPorNumero(numeroEmpleado);
  const existente = await prisma.asistencia.findUnique({
    where: { uq_asistencia_empleado_fecha: { empleadoId: empleado.id, fecha: ahora.fecha } },
    select: { hora: true },
  });
  if (existente) {
    throw new AppError('YA_REGISTRADA', 'Ya registraste tu asistencia hoy.', {
      hora: horaDeBD(existente.hora),
    });
  }

  try {
    const asistencia = await prisma.asistencia.create({
      data: {
        empleadoId: empleado.id,
        fecha: ahora.fecha,
        hora: ahora.hora,
        origen: 'KIOSCO',
        ipOrigen: contexto.ip,
        userAgent: contexto.userAgent,
      },
      select: { hora: true },
    });
    return {
      ok: true,
      nombreCompleto: empleado.nombreCompleto,
      fecha: fechaDeBD(ahora.fecha),
      hora: horaDeBD(asistencia.hora),
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const repetida = await prisma.asistencia.findUnique({
        where: { uq_asistencia_empleado_fecha: { empleadoId: empleado.id, fecha: ahora.fecha } },
        select: { hora: true },
      });
      throw new AppError('YA_REGISTRADA', 'Ya registraste tu asistencia hoy.', {
        hora: repetida ? horaDeBD(repetida.hora) : ahora.horaTexto,
      });
    }
    throw error;
  }
}
