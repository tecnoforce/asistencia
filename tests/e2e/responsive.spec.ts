import 'dotenv/config';
import { expect, test, type Page } from '@playwright/test';
import { esperarHidratacion } from './ayudas';

async function sinOverflowHorizontal(page: Page) {
  const medidas = await page.evaluate(() => ({
    contenido: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(medidas.contenido).toBeLessThanOrEqual(medidas.viewport + 1);
}

async function iniciarSesion(page: Page) {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.getByLabel('Contraseña').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
});

test('kiosco en móvil no desborda y mantiene objetivos táctiles de 48 px', async ({ page }) => {
  await page.goto('/asistencia');
  await esperarHidratacion(page);
  await sinOverflowHorizontal(page);

  const numero = page.locator('#numero-empleado');
  const siguiente = page.getByRole('button', { name: 'Siguiente' });
  expect((await numero.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  expect((await siguiente.boundingBox())?.height).toBeGreaterThanOrEqual(48);

  await numero.fill('99999999');
  await siguiente.click();
  await expect(page.locator('#error-numero')).toBeVisible();
  await sinOverflowHorizontal(page);
});

test('el drawer del panel se abre y se cierra con Escape en móvil', async ({ page }) => {
  await iniciarSesion(page);
  await sinOverflowHorizontal(page);

  const menu = page.getByRole('button', { name: 'Abrir menú' });
  expect((await menu.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  await menu.click();

  const drawer = page.getByRole('dialog', { name: 'Navegación principal' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('link', { name: 'Reportes' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await sinOverflowHorizontal(page);
});

test('las tablas ofrecen scroll accesible y aviso visual en móvil', async ({ page }) => {
  await iniciarSesion(page);
  await page.goto('/admin/empleados');

  const tabla = page.getByRole('region', { name: 'Tabla de datos' });
  await expect(tabla).toBeVisible();
  await expect(tabla).toHaveAttribute('tabindex', '0');
  await expect(page.getByText('Desliza para ver más columnas →')).toBeVisible();
  await sinOverflowHorizontal(page);
});
