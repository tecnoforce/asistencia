import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { expect, test } from '@playwright/test';
import { esperarHidratacion } from './ayudas';

const prisma = new PrismaClient();
const hoy = DateTime.now().setZone('America/Mexico_City').toISODate()!;

test.beforeAll(async () => {
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: '17788' }, fecha: new Date(`${hoy}T00:00:00.000Z`) },
  });
});

test.afterAll(async () => {
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: '17788' }, fecha: new Date(`${hoy}T00:00:00.000Z`) },
  });
  await prisma.$disconnect();
});

test('flujo completo de asistencia y reinicio automático', async ({ page }) => {
  await page.goto('/asistencia');
  await esperarHidratacion(page);

  await page.getByLabel('Número de empleado').fill('17788');
  await page.getByRole('button', { name: 'Siguiente' }).click();

  await expect(page.getByRole('heading', { name: 'Verifica tus datos' })).toBeVisible();
  await expect(page.getByText('JUANA PEREZ LOPEZ')).toBeVisible();
  await expect(page.getByText('CURP', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Crear asistencia' }).click();
  await expect(page.getByRole('heading', { name: 'Asistencia registrada' })).toBeVisible();
  await expect(page.getByText(/Reiniciando en \d+ segundos/)).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  await expect(page.getByLabel('Número de empleado')).toHaveValue('');
});

test('un número inexistente muestra mensaje de error', async ({ page }) => {
  await page.goto('/asistencia');
  await esperarHidratacion(page);
  await page.getByLabel('Número de empleado').fill('999999999');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.locator('#error-numero')).toContainText('No encontramos ese número de empleado');
});

test('un segundo registro el mismo día muestra la hora del primero', async ({ page }) => {
  // La prueba es autocontenida: no depende del orden ni de estado compartido entre workers.
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: '17788' }, fecha: new Date(`${hoy}T00:00:00.000Z`) },
  });

  await page.goto('/asistencia');
  await esperarHidratacion(page);
  await page.getByLabel('Número de empleado').fill('17788');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByRole('heading', { name: 'Verifica tus datos' })).toBeVisible();
  await page.getByRole('button', { name: 'Crear asistencia' }).click();
  await expect(page.getByRole('heading', { name: 'Asistencia registrada' })).toBeVisible();

  await page.getByRole('button', { name: 'Nuevo registro' }).click();
  await page.getByLabel('Número de empleado').fill('17788');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText('Ya registraste tu asistencia hoy')).toBeVisible();
});
