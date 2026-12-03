import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DateTime } from 'luxon';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/errores';
import { consumirLimite } from '@/lib/rate-limit';
import { buscarParaKiosco, registrarEnKiosco } from '@/lib/servicios/asistencia';
import { registrarManual } from '@/lib/servicios/asistencias-admin';
import { aplicarImportacion, simularImportacion } from '@/lib/servicios/importaciones';
import { generarReporte } from '@/lib/servicios/reportes';

const prisma = new PrismaClient();
const hoy = DateTime.now().setZone('America/Mexico_City').toISODate()!;
const numerosPrueba = ['990001', '990002', '990003', '990004', '900001', '900002'];
const contexto = { ip: '127.0.0.1', userAgent: 'vitest' };
const configKioscoOriginal: Record<string, string | null> = {};

async function guardarConfigKiosco(clave: string, valor: string) {
  if (!(clave in configKioscoOriginal)) {
    const actual = await prisma.configuracion.findUnique({ where: { clave } });
    configKioscoOriginal[clave] = actual?.valor ?? null;
  }
  await prisma.configuracion.upsert({
    where: { clave },
    create: { clave, valor },
    update: { valor },
  });
}

async function configurarKioscoAbierto() {
  const ahora = DateTime.now().setZone('America/Mexico_City');
  await guardarConfigKiosco('kiosco_activo', 'true');
  await guardarConfigKiosco(
    'kiosco_hora_inicio',
    ahora.minus({ hours: 1 }).toFormat('HH:mm:ss'),
  );
  await guardarConfigKiosco('kiosco_hora_fin', ahora.plus({ hours: 1 }).toFormat('HH:mm:ss'));
}

async function restaurarConfigKiosco() {
  for (const [clave, valor] of Object.entries(configKioscoOriginal)) {
    if (valor === null) await prisma.configuracion.deleteMany({ where: { clave } });
    else {
      await prisma.configuracion.upsert({
        where: { clave },
        create: { clave, valor },
        update: { valor },
      });
    }
  }
}

async function limpiar() {
  const empleados = await prisma.empleado.findMany({
    where: { numeroEmpleado: { in: numerosPrueba } },
    select: { id: true },
  });
  const filtrosAuditoria = empleados.map((empleado) => ({
    detalle: { path: ['empleadoId'], equals: empleado.id },
  }));
  if (filtrosAuditoria.length) {
    await prisma.auditLog.deleteMany({
      where: { accion: 'ASISTENCIA_MANUAL', OR: filtrosAuditoria },
    });
  }
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: { in: numerosPrueba } } },
  });
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numerosPrueba } } });
  await prisma.importacion.deleteMany({ where: { nombreArchivo: 'empleados_prueba.xlsx' } });
}

async function crearEmpleado(numero: string, estatus: 'ACTIVO' | 'BAJA' = 'ACTIVO') {
  return prisma.empleado.create({
    data: {
      numeroEmpleado: numero,
      nombreCompleto: `EMPLEADO FICTICIO ${numero}`,
      puesto: 'PRUEBA',
      estatus,
    },
  });
}

beforeAll(async () => {
  await limpiar();
  await configurarKioscoAbierto();
});

afterAll(async () => {
  await restaurarConfigKiosco();
  await limpiar();
  await prisma.$disconnect();
});

describe('registro de asistencia en kiosco', () => {
  it('un segundo registro el mismo día responde 409 con la hora del primero', async () => {
    await crearEmpleado('990001');
    const primero = await registrarEnKiosco('990001', contexto);
    expect(primero.ok).toBe(true);

    await expect(registrarEnKiosco('990001', contexto)).rejects.toMatchObject({
      codigo: 'YA_REGISTRADA',
      status: 409,
      datos: { hora: primero.hora },
    } satisfies Partial<AppError>);
  });

  it('dos peticiones simultáneas generan exactamente una asistencia', async () => {
    await crearEmpleado('990002');
    const resultados = await Promise.allSettled([
      registrarEnKiosco('990002', contexto),
      registrarEnKiosco('990002', contexto),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const conteo = await prisma.asistencia.count({
      where: { empleado: { numeroEmpleado: '990002' } },
    });
    expect(conteo).toBe(1);
  });

  it('un empleado dado de baja no puede registrar', async () => {
    await crearEmpleado('990003', 'BAJA');
    await expect(registrarEnKiosco('990003', contexto)).rejects.toMatchObject({
      codigo: 'EMPLEADO_INACTIVO',
    });
  });

  it('no permite buscar ni registrar cuando el kiosco está fuera de horario', async () => {
    const ahora = DateTime.now().setZone('America/Mexico_City');
    await guardarConfigKiosco('kiosco_hora_inicio', ahora.minus({ hours: 3 }).toFormat('HH:mm:ss'));
    await guardarConfigKiosco('kiosco_hora_fin', ahora.minus({ minutes: 1 }).toFormat('HH:mm:ss'));

    await expect(buscarParaKiosco('990001')).rejects.toMatchObject({ codigo: 'FUERA_DE_HORARIO' });
    await expect(registrarEnKiosco('990001', contexto)).rejects.toMatchObject({
      codigo: 'FUERA_DE_HORARIO',
    });

    await configurarKioscoAbierto();
  });

  it('no permite buscar ni registrar cuando el kiosco está inactivo', async () => {
    await guardarConfigKiosco('kiosco_activo', 'false');

    await expect(buscarParaKiosco('990001')).rejects.toMatchObject({ codigo: 'KIOSCO_INACTIVO' });
    await expect(registrarEnKiosco('990001', contexto)).rejects.toMatchObject({
      codigo: 'KIOSCO_INACTIVO',
    });

    await configurarKioscoAbierto();
  });

  it('el reporte R1 devuelve el registro con fecha y hora del servidor', async () => {
    const reporte = await generarReporte('r1', { fechaInicio: hoy, fechaFin: hoy });
    expect(reporte.encabezados).toContain('Fecha');
    expect(reporte.filas.some((fila) => fila.includes('990001'))).toBe(true);
  });
});

describe('registro manual de asistencia', () => {
  it('un segundo registro el mismo día responde 409 y no crea duplicado', async () => {
    const empleado = await crearEmpleado('990004');
    const admin = await prisma.usuarioAdmin.findFirst({ where: { activo: true } });
    expect(admin).not.toBeNull();
    const usuario = { id: admin!.id, nombre: admin!.nombre };
    const datos = {
      empleadoId: empleado.id,
      fecha: hoy,
      hora: '09:00',
      motivo: 'Primera asistencia manual',
    };

    const primero = await registrarManual(datos, usuario, contexto.ip);
    await expect(
      registrarManual({ ...datos, motivo: 'Segunda asistencia manual' }, usuario, contexto.ip),
    ).rejects.toMatchObject({
      codigo: 'YA_REGISTRADA',
      status: 409,
    } satisfies Partial<AppError>);

    const registros = await prisma.asistencia.findMany({ where: { empleadoId: empleado.id } });
    expect(registros).toHaveLength(1);
    expect(registros[0]?.id).toBe(primero.id);
    expect(registros[0]?.observacion).toBe('Primera asistencia manual');
  });
});

describe('importación desde Excel', () => {
  it('aplica el archivo una sola vez: la segunda simulación inserta cero', async () => {
    const admin = await prisma.usuarioAdmin.findFirst({ where: { rol: 'ADMIN' } });
    expect(admin).not.toBeNull();
    const archivo = await readFile(join(process.cwd(), 'tests', 'fixtures', 'empleados_prueba.xlsx'));

    const primera = await simularImportacion(archivo, 'empleados_prueba.xlsx', undefined, admin!.id);
    expect(primera.resumen.totalFilas).toBe(5);
    expect(primera.resumen.nuevos).toBeGreaterThan(0);
    expect(primera.resumen.duplicadosArchivo).toBe(1);
    expect(primera.resumen.invalidos).toBe(1);
    expect(primera.resumen.conflictos).toBe(1);

    const aplicada = await aplicarImportacion(primera.importacion.id, admin!.id, contexto.ip);
    expect(aplicada.insertados).toBe(primera.resumen.nuevos);

    const segunda = await simularImportacion(archivo, 'empleados_prueba.xlsx', undefined, admin!.id);
    expect(segunda.resumen.nuevos).toBe(0);
    const segundaAplicacion = await aplicarImportacion(segunda.importacion.id, admin!.id, contexto.ip);
    expect(segundaAplicacion.insertados).toBe(0);
  });
});

describe('límite de peticiones', () => {
  it('devuelve DEMASIADOS_INTENTOS (429) al exceder el límite', async () => {
    const identificador = `vitest-rate-${Date.now()}`;
    for (let i = 0; i < 20; i += 1) await consumirLimite('buscar', identificador);
    await expect(consumirLimite('buscar', identificador)).rejects.toMatchObject({
      codigo: 'DEMASIADOS_INTENTOS',
      status: 429,
    });
  });
});
