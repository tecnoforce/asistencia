import { Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { registrarAuditoria } from '../auditoria';
import { prisma } from '../db';
import { AppError } from '../errores';
import { exportarXLSX } from '../excel/exportar';
import {
  abrirLibro,
  clasificarFilas,
  detectarEncabezados,
  elegirHoja,
  nombresDeHojas,
  parsearFilas,
  resumenClasificaciones,
  type FilaProcesada,
} from '../excel/importar-empleados';

function aFecha(fecha: string | null): Date | null {
  return fecha ? new Date(`${fecha}T00:00:00.000Z`) : null;
}

export async function simularImportacion(
  archivo: Buffer,
  nombreArchivo: string,
  hojaSolicitada: string | undefined,
  usuarioId: number,
) {
  const libro = await abrirLibro(archivo);
  const hojas = nombresDeHojas(libro);
  const hoja = elegirHoja(libro, hojaSolicitada);

  let cabeceras: ReturnType<typeof detectarEncabezados>;
  try {
    cabeceras = detectarEncabezados(hoja);
  } catch (error) {
    throw new AppError(
      'COLUMNAS_FALTANTES',
      error instanceof Error ? error.message : 'No se pudieron leer los encabezados.',
    );
  }

  const filasNormalizadas = parsearFilas(hoja, cabeceras.fila, cabeceras.columnas);
  const numeros = filasNormalizadas
    .map((f) => f.datos.numeroEmpleado)
    .filter((n): n is string => Boolean(n));
  const curps = filasNormalizadas
    .map((f) => f.datos.curp)
    .filter((c): c is string => Boolean(c));

  const [empleadosPorNumero, empleadosPorCurp] = await Promise.all([
    prisma.empleado.findMany({
      where: { numeroEmpleado: { in: numeros } },
      select: { numeroEmpleado: true },
    }),
    prisma.empleado.findMany({
      where: { curp: { in: curps } },
      select: { curp: true },
    }),
  ]);

  const filas = clasificarFilas(
    filasNormalizadas,
    new Set(empleadosPorNumero.map((e) => e.numeroEmpleado)),
    new Set(empleadosPorCurp.map((e) => e.curp).filter((c): c is string => Boolean(c))),
  );
  const resumen = resumenClasificaciones(filas);

  const importacion = await prisma.importacion.create({
    data: {
      nombreArchivo: nombreArchivo.slice(0, 200),
      hoja: hoja.name.slice(0, 100),
      usuarioId,
      estado: 'SIMULADA',
      totalFilas: resumen.totalFilas,
      nuevos: resumen.nuevos,
      existentes: resumen.existentes,
      duplicadosArchivo: resumen.duplicadosArchivo,
      // Columna histórica: las vacantes ya no se clasifican ni se reportan.
      vacantes: 0,
      invalidos: resumen.invalidos,
      conflictos: resumen.conflictos,
      filasJson: filas as unknown as Prisma.InputJsonValue,
    },
    select: {
      id: true,
      nombreArchivo: true,
      hoja: true,
      estado: true,
      totalFilas: true,
      nuevos: true,
      existentes: true,
      duplicadosArchivo: true,
      vacantes: true,
      invalidos: true,
      conflictos: true,
      createdAt: true,
    },
  });

  return { hojas, importacion, resumen };
}

export async function aplicarImportacion(id: number, usuarioId: number, ip: string | null) {
  // Reclamo atómico: solo una petición puede pasar de SIMULADA a APLICANDO.
  const reclamada = await prisma.importacion.updateMany({
    where: { id, estado: 'SIMULADA' },
    data: { estado: 'APLICANDO' },
  });
  if (reclamada.count !== 1) {
    throw new AppError('IMPORTACION_NO_APLICABLE', 'La simulación ya fue aplicada o cancelada.');
  }

  try {
    const resultado = await prisma.$transaction(async (tx) => {
      const importacion = await tx.importacion.findUnique({ where: { id } });
      if (!importacion || importacion.estado !== 'APLICANDO') {
        throw new AppError('IMPORTACION_NO_APLICABLE', 'La simulación ya fue aplicada o cancelada.');
      }
      const filas = (importacion.filasJson ?? []) as unknown as FilaProcesada[];
      const candidatos = filas.filter((f) => f.clasificacion === 'NUEVO' && f.datos.numeroEmpleado);
      const numeros = candidatos.map((f) => f.datos.numeroEmpleado!);
      const yaExistentes = await tx.empleado.findMany({
        where: { numeroEmpleado: { in: numeros } },
        select: { numeroEmpleado: true },
      });
      const conjunto = new Set(yaExistentes.map((e) => e.numeroEmpleado));
      const datos = candidatos
        .filter((f) => !conjunto.has(f.datos.numeroEmpleado!))
        .map((f) => ({
          numeroEmpleado: f.datos.numeroEmpleado!,
          nombreCompleto: f.datos.nombreCompleto!,
          puesto: f.datos.puesto,
          direccionArea: f.datos.direccionArea,
          estado: f.datos.estado,
          municipio: f.datos.municipio,
          cuadrante: f.datos.cuadrante,
          fechaContratacion: aFecha(f.datos.fechaContratacion),
          telefono: f.datos.telefono,
          telefonoEmergencia: f.datos.telefonoEmergencia,
          correo: f.datos.correo,
          rfc: f.datos.rfc,
          curp: f.datos.curp,
          nss: f.datos.nss,
          domicilio: f.datos.domicilio,
          codigoPostal: f.datos.codigoPostal,
          escolaridad: f.datos.escolaridad,
          estatus: 'ACTIVO' as const,
          importacionId: id,
        }));

      const creados = datos.length
        ? await tx.empleado.createManyAndReturn({ data: datos, skipDuplicates: true })
        : [];

      if (creados.length) {
        await tx.empleadoEstatusHistorial.createMany({
          data: creados.map((empleado) => ({
            empleadoId: empleado.id,
            estatus: 'ACTIVO' as const,
            fechaDesde: empleado.fechaContratacion ?? new Date(`${DateTime.now().setZone('America/Mexico_City').toISODate()}T00:00:00.000Z`),
            motivo: 'Alta por importación',
          })),
        });
      }

      await tx.importacion.update({
        where: { id },
        data: {
          estado: 'APLICADA',
          insertados: creados.length,
          aplicadaEn: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          usuarioId,
          accion: 'IMPORTAR_EMPLEADOS',
          entidad: 'IMPORTACION',
          entidadId: String(id),
          detalle: { insertados: creados.length, archivo: importacion.nombreArchivo } as Prisma.InputJsonValue,
          ip,
        },
      });
      return { insertados: creados.length, nuevos: importacion.nuevos };
    });
    return resultado;
  } catch (error) {
    // Libera el reclamo solo si la importación sigue en APLICANDO.
    await prisma.importacion.updateMany({
      where: { id, estado: 'APLICANDO' },
      data: { estado: 'SIMULADA' },
    });
    throw error;
  }
}

export async function cancelarImportacion(id: number, usuarioId: number, ip: string | null) {
  const cancelada = await prisma.importacion.updateMany({
    where: { id, estado: 'SIMULADA' },
    data: { estado: 'CANCELADA' },
  });
  if (cancelada.count !== 1) {
    throw new AppError('IMPORTACION_NO_APLICABLE', 'La simulación no existe o ya fue cerrada.');
  }
  await registrarAuditoria({
    usuarioId,
    accion: 'CANCELAR_IMPORTACION',
    entidad: 'IMPORTACION',
    entidadId: String(id),
    ip,
  });
  return { ok: true };
}

export async function listarImportaciones(pagina: number, tamano: number) {
  const [datos, total] = await Promise.all([
    prisma.importacion.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (pagina - 1) * tamano,
      take: tamano,
      select: {
        id: true,
        nombreArchivo: true,
        hoja: true,
        estado: true,
        usuario: { select: { nombre: true } },
        totalFilas: true,
        nuevos: true,
        insertados: true,
        createdAt: true,
        aplicadaEn: true,
      },
    }),
    prisma.importacion.count(),
  ]);
  return { datos, total, pagina, tamano };
}

export async function obtenerImportacion(id: number, pagina = 1, tamano = 50) {
  const importacion = await prisma.importacion.findUnique({
    where: { id },
    select: {
      id: true,
      nombreArchivo: true,
      hoja: true,
      estado: true,
      totalFilas: true,
      nuevos: true,
      existentes: true,
      duplicadosArchivo: true,
      vacantes: true,
      invalidos: true,
      conflictos: true,
      insertados: true,
      createdAt: true,
      aplicadaEn: true,
      filasJson: true,
    },
  });
  if (!importacion) throw new AppError('SIMULACION_NO_ENCONTRADA', 'Importación no encontrada.');
  const filas = (importacion.filasJson ?? []) as unknown as FilaProcesada[];
  return {
    ...importacion,
    filasJson: undefined,
    filas: {
      datos: filas.slice((pagina - 1) * tamano, pagina * tamano),
      total: filas.length,
      pagina,
      tamano,
    },
  };
}

export async function reporteImportacion(id: number): Promise<Buffer> {
  const importacion = await prisma.importacion.findUnique({ where: { id } });
  if (!importacion) throw new AppError('SIMULACION_NO_ENCONTRADA', 'Importación no encontrada.');
  const filas = (importacion.filasJson ?? []) as unknown as FilaProcesada[];
  return exportarXLSX(
    'Resultado importacion',
    ['Fila', 'Clasificación', 'Número', 'Nombre', 'Motivo', 'Advertencias'],
    filas.map((f) => [
      f.fila,
      f.clasificacion,
      f.datos.numeroEmpleado,
      f.datos.nombreCompleto,
      f.motivo ?? '',
      f.advertencias.join('; '),
    ]),
  );
}

export async function plantillaExcel(): Promise<Buffer> {
  return exportarXLSX(
    'Plantilla empleados',
    [
      'NO. DE EMP.',
      'NOMBRE',
      'PUESTO (SUGERIDO)',
      'DIRECCION NACIONAL',
      'ESTADO MUNICIPIO ALCALDIA',
      'ALCALDIA O MUNICIPIO',
      'CUADRANTE',
      'FECHA DE CONTRATACION',
      'TELEFONO',
      'TELEFONO DE EMERGENCIA',
      'RFC',
      'CURP',
      'NSS (IMSS)',
      'DOMICILIO',
      'C.P.',
      'CORREO ELECTRONICO',
      'ULTIMO GRADO DE ESTUDIOS',
    ],
    [
      [
        '17788',
        'JUANA PEREZ LOPEZ',
        'ADMINISTRATIVO DE OFICINA',
        'DIRECCION DE SALUD',
        'SAN LUIS POTOSI',
        'SAN LUIS POTOSI',
        1,
        '01/01/2024',
        '4441234567',
        '4447654321',
        'PELJ840101AB1',
        'PELJ840101MDFPRS01',
        '12345678901',
        'CALLE FICTICIA 123, CP. 78230',
        '',
        'juana.perez@example.com',
        'LICENCIATURA',
      ],
    ],
  );
}
