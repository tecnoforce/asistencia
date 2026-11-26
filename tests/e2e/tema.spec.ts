import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { esperarHidratacion } from './ayudas';

test('el kiosco cambia a tema oscuro, lo recuerda y puede volver a claro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/asistencia');
  await esperarHidratacion(page);

  const raiz = page.locator('html');
  await expect(raiz).not.toHaveClass(/dark/);
  const fondoClaro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.getByRole('button', { name: /Tema:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Oscuro' }).click();
  await expect(raiz).toHaveClass(/dark/);
  await expect(page.getByRole('button', { name: /Tema: Oscuro/ })).toBeVisible();
  const fondoOscuro = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(fondoOscuro).not.toBe(fondoClaro);

  await page.reload();
  await esperarHidratacion(page);
  await expect(raiz).toHaveClass(/dark/);

  await page.getByRole('button', { name: /Tema:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Claro' }).click();
  await expect(raiz).not.toHaveClass(/dark/);
});

test('la opción sistema sigue la preferencia del dispositivo', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/asistencia');
  await esperarHidratacion(page);

  const raiz = page.locator('html');
  await expect(raiz).toHaveClass(/dark/);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(raiz).not.toHaveClass(/dark/);
});

test('el panel cambia el tema y lo conserva entre páginas', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.getByLabel('Contraseña').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const raiz = page.locator('html');
  await page.getByRole('button', { name: /Tema:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Oscuro' }).click();
  await expect(raiz).toHaveClass(/dark/);

  await page.goto('/admin/reportes');
  await expect(raiz).toHaveClass(/dark/);
});
