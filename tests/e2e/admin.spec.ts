import 'dotenv/config';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { expect, test } from '@playwright/test';
import { esperarHidratacion } from './ayudas';

const prisma = new PrismaClient();

async function limpiarImportacion() {
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: { in: ['900001', '900002'] } } },
  });
  await prisma.empleado.deleteMany({
    where: { numeroEmpleado: { in: ['900001', '900002'] } },
  });
  await prisma.importacion.deleteMany({ where: { nombreArchivo: 'empleados_prueba.xlsx' } });
}

test.beforeEach(async () => {
  await limpiarImportacion();
});

test.afterAll(async () => {
  await limpiarImportacion();
  await prisma.$disconnect();
});

test('acceso a /admin sin sesión redirige al login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
  await esperarHidratacion(page);
  await expect(page.getByRole('heading', { name: 'Acceso a Recursos Humanos' })).toBeVisible();
});

test('login, importación de Excel y empleados visibles', async ({ page }) => {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/importar');
  await esperarHidratacion(page);
  await page.locator('#archivo').setInputFiles(
    join(process.cwd(), 'tests', 'fixtures', 'empleados_prueba.xlsx'),
  );
  await page.getByRole('button', { name: 'Simular importación' }).click();

  await expect(page.getByRole('heading', { name: 'Resultado de la simulación' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Importar \d+ empleados nuevos/ })).toBeVisible();
  await page.getByRole('button', { name: /Importar \d+ empleados nuevos/ }).click();
  await expect(page.getByText(/Se insertaron \d+ empleados nuevos/)).toBeVisible();

  await page.goto('/admin/empleados?q=900001');
  await expect(page.getByText('ANA FICTICIA PRUEBA')).toBeVisible();
});

test('reporte R1 por rango y descarga de Excel', async ({ page }) => {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/reportes');
  await esperarHidratacion(page);
  const hoy = DateTime.now().setZone('America/Mexico_City').toFormat('dd/MM/yyyy');
  await page.locator('#fecha-inicio').fill(hoy);
  await page.locator('#fecha-fin').fill(hoy);
  await expect(page.locator('#fecha-inicio')).toHaveValue(hoy);
  await expect(page.locator('#fecha-fin')).toHaveValue(hoy);
  await page.getByRole('button', { name: 'Generar' }).click();
  await expect(page.getByRole('heading', { name: 'asistencias_por_rango' })).toBeVisible();

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar Excel' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('asistencias_por_rango.xlsx');
});

test('registro manual busca empleado por número y por nombre', async ({ page }) => {
  const numero = '910123';
  const nombre = 'JOSÉ FICTICIO MANUAL';
  const motivo = 'Prueba de búsqueda manual';
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  await prisma.empleado.create({ data: { numeroEmpleado: numero, nombreCompleto: nombre } });

  try {
    const respuestaLogin = await page.request.post('/api/admin/auth/login', {
      data: {
        email: process.env.ADMIN_EMAIL ?? 'admin@example.com',
        password: process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123',
      },
    });
    expect(respuestaLogin.ok()).toBeTruthy();

    await page.goto('/admin/asistencias');
    await expect(page).toHaveURL(/\/admin\/asistencias/);
    await esperarHidratacion(page);

    const buscador = page.locator('#empleado-busqueda');
    const lista = page.getByRole('listbox', { name: 'Empleados' });
    const opcion = lista.getByRole('option', { name: `${numero} · ${nombre}` });
    await expect(page.getByRole('button', { name: 'Registrar asistencia' })).toBeDisabled();

    await buscador.fill(numero);
    await expect(opcion).toBeVisible();
    await opcion.click();
    await expect(buscador).toHaveValue(`${numero} · ${nombre}`);

    await page.getByLabel('Motivo (obligatorio)').fill(motivo);
    await page.getByRole('button', { name: 'Registrar asistencia' }).click();
    await expect(page.getByRole('status')).toHaveText('Asistencia registrada correctamente.');

    const registro = await prisma.asistencia.findFirst({
      where: { empleado: { numeroEmpleado: numero }, observacion: motivo },
    });
    expect(registro).not.toBeNull();

    await buscador.fill('ficticio manual');
    await expect(opcion).toBeVisible();
  } finally {
    await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: numero } } });
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  }
});

test('reportes resaltan retardos en naranja y faltas en rojo', async ({ page }) => {
  const zona = 'America/Mexico_City';
  const hoyISO = DateTime.now().setZone(zona).toISODate()!;
  let laborable = DateTime.now().setZone(zona).minus({ days: 1 });
  while (laborable.weekday > 5) laborable = laborable.minus({ days: 1 });
  const laborableISO = laborable.toISODate()!;

  const numeroRetardo = '920001';
  const numeroFalta = '920002';
  const numeros = [numeroRetardo, numeroFalta];

  await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  const empleadoRetardo = await prisma.empleado.create({
    data: { numeroEmpleado: numeroRetardo, nombreCompleto: 'RETARDO COLOR PRUEBA' },
  });
  await prisma.empleado.create({
    data: { numeroEmpleado: numeroFalta, nombreCompleto: 'FALTA COLOR PRUEBA' },
  });
  const horaRetardo = new Date('1970-01-01T23:59:00.000Z');
  await prisma.asistencia.create({
    data: { empleadoId: empleadoRetardo.id, fecha: new Date(`${hoyISO}T00:00:00.000Z`), hora: horaRetardo },
  });
  await prisma.asistencia.create({
    data: { empleadoId: empleadoRetardo.id, fecha: new Date(`${laborableISO}T00:00:00.000Z`), hora: horaRetardo },
  });

  try {
    await page.goto('/admin/login');
    await esperarHidratacion(page);
    await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
    await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto('/admin/reportes');
    await esperarHidratacion(page);

    const visible = (iso: string) => DateTime.fromISO(iso, { zone: zona }).toFormat('dd/MM/yyyy');

    // R7: la fila del empleado con retardo va en naranja y la del que falta en rojo.
    await page.locator('#fecha-inicio').fill(visible(hoyISO));
    await page.locator('#fecha-fin').fill(visible(hoyISO));
    await page.locator('#tipo-reporte').selectOption('r7');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'asistencia_del_dia' })).toBeVisible();
    await expect(page.locator('tbody tr').filter({ hasText: numeroRetardo })).toHaveAttribute('data-estado', 'retardo');
    await expect(page.locator('tbody tr').filter({ hasText: numeroFalta })).toHaveAttribute('data-estado', 'falta');

    // R4 y R3: todos los renglones son retardos / faltas respectivamente.
    await page.locator('#fecha-inicio').fill(visible(laborableISO));
    await page.locator('#fecha-fin').fill(visible(laborableISO));

    await page.locator('#tipo-reporte').selectOption('r4');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'retardos_por_rango' })).toBeVisible();
    await expect(page.locator('tbody tr').filter({ hasText: numeroRetardo })).toHaveAttribute('data-estado', 'retardo');

    await page.locator('#tipo-reporte').selectOption('r3');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'faltas_por_rango' })).toBeVisible();
    await expect(page.locator('tbody tr').filter({ hasText: numeroFalta })).toHaveAttribute('data-estado', 'falta');

    // R5: solo la celda del día se resalta; la fila permanece normal.
    await page.locator('#tipo-reporte').selectOption('r5');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'matriz_asistencia' })).toBeVisible();
    const filaRetardo = page.locator('tbody tr').filter({ hasText: numeroRetardo });
    const filaFalta = page.locator('tbody tr').filter({ hasText: numeroFalta });
    await expect(filaRetardo).toHaveAttribute('data-estado', 'normal');
    await expect(filaRetardo.locator('td[data-estado="retardo"]').first()).toBeVisible();
    await expect(filaFalta.locator('td[data-estado="falta"]').first()).toBeVisible();
  } finally {
    await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  }
});
