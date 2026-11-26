import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { exportarXLSX } from '../src/lib/excel/exportar';

const prisma = new PrismaClient();

async function main() {
  const [empleados, asistencias] = await Promise.all([
    prisma.empleado.findMany({ orderBy: { numeroEmpleado: 'asc' } }),
    prisma.asistencia.findMany({
      include: { empleado: { select: { numeroEmpleado: true, nombreCompleto: true } } },
      orderBy: [{ fecha: 'asc' }],
    }),
  ]);

  const libro = await exportarXLSX(
    'Empleados',
    ['Número', 'Nombre', 'Puesto', 'Área', 'Estatus', 'CURP', 'RFC', 'NSS', 'Domicilio'],
    empleados.map((e) => [
      e.numeroEmpleado,
      e.nombreCompleto,
      e.puesto ?? '',
      e.direccionArea ?? '',
      e.estatus,
      e.curp ?? '',
      e.rfc ?? '',
      e.nss ?? '',
      e.domicilio ?? '',
    ]),
  );
  const asistenciasXLSX = await exportarXLSX(
    'Asistencias',
    ['Fecha', 'Hora', 'Número', 'Nombre', 'Origen', 'Observación'],
    asistencias.map((a) => [
      a.fecha.toISOString().substring(0, 10),
      a.hora.toISOString().substring(11, 19),
      a.empleado.numeroEmpleado,
      a.empleado.nombreCompleto,
      a.origen,
      a.observacion ?? '',
    ]),
  );

  const carpeta = join(process.cwd(), 'backups');
  await mkdir(carpeta, { recursive: true });
  const sello = new Date().toISOString().replace(/[:.]/g, '-');
  await writeFile(join(carpeta, `empleados-${sello}.xlsx`), libro);
  await writeFile(join(carpeta, `asistencias-${sello}.xlsx`), asistenciasXLSX);
  console.log(`Respaldo generado en ${carpeta}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
