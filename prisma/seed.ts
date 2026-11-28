import 'dotenv/config';
import { hash } from '@node-rs/argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CONFIGURACION: Record<string, string> = {
  hora_entrada: '09:00',
  tolerancia_minutos: '10',
  dias_laborales: '1,2,3,4,5',
  zona_horaria: 'America/Mexico_City',
  kiosco_activo: 'true',
  kiosco_hora_inicio: '05:00',
  kiosco_hora_fin: '23:59',
  nombre_institucion: process.env.NOMBRE_INSTITUCION ?? 'Recursos Humanos',
};

const EMPLEADOS = [
  { numeroEmpleado: '17788', nombreCompleto: 'JUANA PEREZ LOPEZ', puesto: 'ADMINISTRATIVO DE OFICINA', direccionArea: 'DIRECCION DE SALUD', municipio: 'SAN LUIS POTOSI', cuadrante: 1 },
  { numeroEmpleado: '17789', nombreCompleto: 'CARLOS RAMIREZ HERNANDEZ', puesto: 'ENFERMERO', direccionArea: 'HOSPITAL GENERAL', municipio: 'SAN LUIS POTOSI', cuadrante: 2 },
  { numeroEmpleado: '17790', nombreCompleto: 'MARIA GARCIA MARTINEZ', puesto: 'MEDICA', direccionArea: 'CENTRO DE SALUD', municipio: 'RIO VERDE', cuadrante: 3 },
  { numeroEmpleado: '17791', nombreCompleto: 'JORGE LOPEZ SANCHEZ', puesto: 'CONDUCTOR', direccionArea: 'DIRECCION DE SALUD', municipio: 'SAN LUIS POTOSI', cuadrante: 1 },
  { numeroEmpleado: '17792', nombreCompleto: 'ANA MARTINEZ RUIZ', puesto: 'CONTADORA', direccionArea: 'ADMINISTRACION', municipio: 'SAN LUIS POTOSI', cuadrante: 4 },
  { numeroEmpleado: '17793', nombreCompleto: 'LUIS HERNANDEZ CRUZ', puesto: 'MANTENIMIENTO', direccionArea: 'SERVICIOS GENERALES', municipio: 'SAN LUIS POTOSI', cuadrante: 2 },
  { numeroEmpleado: '17794', nombreCompleto: 'ROSA DIAZ TORRES', puesto: 'FARMACEUTICA', direccionArea: 'FARMACIA CENTRAL', municipio: 'SAN LUIS POTOSI', cuadrante: 3 },
  { numeroEmpleado: '17795', nombreCompleto: 'MIGUEL TORRES VARGAS', puesto: 'INFORMATICO', direccionArea: 'TECNOLOGIAS DE LA INFORMACION', municipio: 'SAN LUIS POTOSI', cuadrante: 4 },
  { numeroEmpleado: '17796', nombreCompleto: 'ELENA VARGAS FLORES', puesto: 'PSICOLOGA', direccionArea: 'DIRECCION DE SALUD', municipio: 'RIO VERDE', cuadrante: 1 },
  { numeroEmpleado: '17797', nombreCompleto: 'PABLO FLORES MENDEZ', puesto: 'ALMACENISTA', direccionArea: 'ALMACEN', municipio: 'SAN LUIS POTOSI', cuadrante: 2 },
];

async function main() {
  for (const [clave, valor] of Object.entries(CONFIGURACION)) {
    await prisma.configuracion.upsert({
      where: { clave },
      create: { clave, valor },
      update: { valor },
    });
  }

  const email = (process.env.ADMIN_EMAIL ?? 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123';
  await prisma.usuarioAdmin.upsert({
    where: { email },
    create: {
      email,
      nombre: 'Administrador del sistema',
      passwordHash: await hash(password),
      rol: 'ADMIN',
      activo: true,
    },
    update: {},
  });

  for (const empleado of EMPLEADOS) {
    const registrado = await prisma.empleado.upsert({
      where: { numeroEmpleado: empleado.numeroEmpleado },
      create: {
        ...empleado,
        estado: 'SAN LUIS POTOSI',
        fechaContratacion: new Date('2024-01-01T00:00:00.000Z'),
        estatus: 'ACTIVO',
      },
      update: {},
    });
    const historial = await prisma.empleadoEstatusHistorial.count({
      where: { empleadoId: registrado.id },
    });
    if (historial === 0) {
      await prisma.empleadoEstatusHistorial.create({
        data: {
          empleadoId: registrado.id,
          estatus: 'ACTIVO',
          fechaDesde: registrado.fechaContratacion ?? new Date('2024-01-01T00:00:00.000Z'),
          motivo: 'Seed inicial',
        },
      });
    }
  }
  console.log('Seed completado: configuración, usuario ADMIN y 10 empleados ficticios.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
