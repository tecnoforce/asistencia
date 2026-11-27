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
