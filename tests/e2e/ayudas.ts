import type { Page } from '@playwright/test';

/** Espera a que React termine de hidratar el componente cliente antes de interactuar. */
export async function esperarHidratacion(page: Page): Promise<void> {
  await page.locator('[data-hidratado="true"]').waitFor({ state: 'attached' });
}

/** Elige una opción de un Combobox por su valor real (el input visible muestra la etiqueta). */
export async function elegirCombobox(page: Page, id: string, valor: string): Promise<void> {
  await page.locator(`#${id}`).first().click();
  await page.locator(`[role="option"][data-value="${valor}"]`).first().click();
}
