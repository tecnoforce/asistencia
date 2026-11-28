import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cambiarEstatus, crearEmpleado, detalleEmpleadoSeguro } from '@/lib/servicios/empleados';
import { aplicarImportacion, reporteImportacion } from '@/lib/servicios/importaciones';
import { datosDashboard, generarReporte } from '@/lib/servicios/reportes';

const prisma = new PrismaClient();
const numeros = ['950001', '950002', '950003', '950004', '950005', '950010'];
const hoyISO = DateTime.now().setZone('America/Mexico_City').toISODate()!;
const hoy = new Date(`${hoyISO}T00:00:00.000Z`);
const diaHoy = DateTime.now().setZone('America/Mexico_City').weekday;
let diasLaboralesOriginales = '1,2,3,4,5';
let importacionId: number | null = null;

async function configDiasLaborales(valor: string) {
  await prisma.configuracion.upsert({
    where: { clave: 'dias_laborales' },
    create: { clave: 'dias_laborales', valor },
    update: { valor },
  });
}

async function limpiar() {
  const empleados = await prisma.empleado.findMany({
    where: { numeroEmpleado: { in: numeros } },
    select: { id: true },
  });
  const ids = empleados.map((e) => String(e.id));
  await prisma.auditLog.deleteMany({
    where: {
      OR: [
        { entidadId: { in: ids } },
        ...(importacionId ? [{ entidadId: String(importacionId) }] : []),
      ],
    },
  });
  await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  if (importacionId) {
    await prisma.importacion.deleteMany({ where: { id: importacionId } });
    importacionId = null;
  }
}

async function crearDirecto(numero: string, cuadrante?: number) {
  return prisma.empleado.create({
    data: {
      numeroEmpleado: numero,
      nombreCompleto: `EMPLEADO FICTICIO ${numero}`,
      puesto: 'PRUEBA P0',
      cuadrante,
      estatus: 'ACTIVO',
    },
  });
}

beforeAll(async () => {
  await limpiar();
  const config = await prisma.configuracion.findUnique({ where: { clave: 'dias_laborales' } });
  diasLaboralesOriginales = config?.valor ?? '1,2,3,4,5';
});

afterAll(async () => {
  await configDiasLaborales(diasLaboralesOriginales);
  await limpiar();
  await prisma.$disconnect();
});

describe('P0-1: detalle seguro de empleado', () => {
  it('enmascara sensibles para CONSULTA y los muestra para RH', async () => {
    const empleado = await crearDirecto('950001');
    await prisma.empleado.update({
      where: { id: empleado.id },
      data: {
        curp: 'ABCDEFGH123456HUSA',
        rfc: 'ABC123456HIJ',
        nss: '12345678901',
        domicilio: 'CALLE PRUEBA 123',
        telefono: '5551234567',
      },
    });

    const enmascarado = await detalleEmpleadoSeguro(empleado.id, false);
    expect(enmascarado.curp).toContain('•');
    expect(enmascarado.rfc).toContain('•');
    expect(enmascarado.nss).toContain('•');
    expect(enmascarado.domicilio).toBe('••••••••');
    expect(enmascarado.telefono).toBe('••••••••');

    const completo = await detalleEmpleadoSeguro(empleado.id, true);
    expect(completo.curp).toBe('ABCDEFGH123456HUSA');
    expect(completo.domicilio).toBe('CALLE PRUEBA 123');
  });
});

describe('P0-2 y P0-3: dashboard y porcentajes', () => {
  it('no marca faltantes en día inhábil', async () => {
    const otroDia = diaHoy === 1 ? 2 : 1;
    await configDiasLaborales(String(otroDia));
    await crearDirecto('950002');

    const datos = await datosDashboard();
    expect(datos.diaHabil).toBe(false);
    expect(datos.faltantes.some((f) => f.numeroEmpleado === '950002')).toBe(false);
    expect(datos.porcentaje).toBeNull();
  });

  it('en día hábil detecta faltantes y nunca excede 100% en R2/R6', async () => {
    await configDiasLaborales(String(diaHoy));
    const asistido = await crearDirecto('950003', 99);
    await crearDirecto('950004', 99);
    await prisma.asistencia.create({
      data: { empleadoId: asistido.id, fecha: hoy, hora: new Date('2026-01-01T09:00:00.000Z') },
    });

    const datos = await datosDashboard();
    expect(datos.diaHabil).toBe(true);
    expect(datos.faltantes.some((f) => f.numeroEmpleado === '950004')).toBe(true);
    expect(datos.porcentaje).not.toBeNull();
    expect(datos.porcentaje!).toBeLessThanOrEqual(100);

    const r2 = await generarReporte('r2', {
      fechaInicio: hoyISO,
      fechaFin: hoyISO,
      empleadoId: asistido.id,
    });
    expect(r2.filas[0][2]).toBe(1);
    expect(r2.filas[0][6]).toBe('100%');

    const r6 = await generarReporte('r6', { fechaInicio: hoyISO, fechaFin: hoyISO, cuadrante: 99 });
    for (const fila of r6.filas) {
      expect(Number(String(fila[6]).replace('%', ''))).toBeLessThanOrEqual(100);
    }
    expect(r6.filas.length).toBeGreaterThan(0);
  });
});

describe('P0-5: historial de estatus', () => {
  it('no genera faltas durante una baja seguida de reactivación', async () => {
    await configDiasLaborales(String(diaHoy));
    const empleado = await crearEmpleado({
      numeroEmpleado: '950005',
      nombreCompleto: 'EMPLEADO BAJA Y ALTA',
      puesto: 'PRUEBA P0',
      direccionArea: null,
      estado: null,
      municipio: null,
      cuadrante: null,
      fechaContratacion: '2026-01-01',
      telefono: null,
      telefonoEmergencia: null,
      correo: null,
      rfc: null,
      curp: null,
      nss: null,
      domicilio: null,
      codigoPostal: null,
      escolaridad: null,
    });

    await cambiarEstatus(empleado.id, 'BAJA', '2026-06-01', 'Prueba de baja', 1);
    await cambiarEstatus(empleado.id, 'ACTIVO', null, 'Prueba de reactivación', 1);

    const historial = await prisma.empleadoEstatusHistorial.findMany({
      where: { empleadoId: empleado.id },
      orderBy: { fechaDesde: 'asc' },
    });
    expect(historial).toHaveLength(3);

    const duranteBaja = await generarReporte('r3', {
      fechaInicio: '2026-06-02',
      fechaFin: '2026-06-09',
      empleadoId: empleado.id,
    });
    expect(duranteBaja.filas).toHaveLength(0);

    const despuesDeAlta = await generarReporte('r3', {
      fechaInicio: hoyISO,
      fechaFin: hoyISO,
      empleadoId: empleado.id,
    });
    expect(despuesDeAlta.filas).toHaveLength(1);
  });
});

describe('P0-6 y P0-8: importaciones concurrentes', () => {
  it('aplica una sola vez y conserva el reporte de filas', async () => {
    const usuario = await prisma.usuarioAdmin.findFirst({ select: { id: true } });
    expect(usuario).not.toBeNull();

    const importacion = await prisma.importacion.create({
      data: {
        nombreArchivo: 'concurrencia_prueba.xlsx',
        hoja: 'Empleados',
        usuarioId: usuario!.id,
        estado: 'SIMULADA',
        totalFilas: 1,
        nuevos: 1,
        filasJson: [
          {
            fila: 2,
            datos: {
              numeroEmpleado: '950010',
              nombreCompleto: 'EMPLEADO CONCURRENTE',
              puesto: 'PRUEBA P0',
              direccionArea: null,
              estado: null,
              municipio: null,
              cuadrante: null,
              fechaContratacion: null,
              telefono: null,
              telefonoEmergencia: null,
              correo: null,
              rfc: null,
              curp: null,
              nss: null,
              domicilio: null,
              codigoPostal: null,
              escolaridad: null,
            },
            advertencias: [],
            clasificacion: 'NUEVO',
          },
        ],
      },
    });
    importacionId = importacion.id;

    const resultados = await Promise.allSettled([
      aplicarImportacion(importacion.id, usuario!.id, '127.0.0.1'),
      aplicarImportacion(importacion.id, usuario!.id, '127.0.0.1'),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((r) => r.status === 'rejected')).toHaveLength(1);

    const final = await prisma.importacion.findUniqueOrThrow({ where: { id: importacion.id } });
    expect(final.estado).toBe('APLICADA');
    expect(final.filasJson).not.toBeNull();

    const empleado = await prisma.empleado.findUniqueOrThrow({
      where: { numeroEmpleado: '950010' },
    });
    const historial = await prisma.empleadoEstatusHistorial.count({
      where: { empleadoId: empleado.id },
    });
    expect(historial).toBe(1);

    const reporte = await reporteImportacion(importacion.id);
    expect(reporte.length).toBeGreaterThan(0);

    await expect(
      aplicarImportacion(importacion.id, usuario!.id, '127.0.0.1'),
    ).rejects.toMatchObject({ codigo: 'IMPORTACION_NO_APLICABLE' });
  });
});
