import type { Page } from '@playwright/test';

/** Espera a que React termine de hidratar el componente cliente antes de interactuar. */
export async function esperarHidratacion(page: Page): Promise<void> {
  await page.locator('[data-hidratado="true"]').waitFor({ state: 'attached' });
}
