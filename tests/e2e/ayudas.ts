import { expect, type Page } from '@playwright/test';

/** Espera a que React termine de hidratar el componente cliente antes de interactuar. */
export async function esperarHidratacion(page: Page): Promise<void> {
  await page.locator('[data-hidratado="true"]').first().waitFor({ state: 'attached' });
}

/** Elige una opción de un Combobox por su valor real (el input visible muestra la etiqueta). */
export async function elegirCombobox(page: Page, id: string, valor: string): Promise<void> {
  const entrada = page.locator(`#${id}`).first();
  const opcion = page.locator(`[role="option"][data-value="${valor}"]`).first();
  // Tras cada "Filtrar" la página se recarga: esperar a la hidratación evita que
  // el primer clic sea ignorado por un componente aún no montado en el cliente.
  await expect(entrada).toHaveAttribute('data-hidratado', 'true');
  await entrada.click();
  await expect(opcion).toBeVisible();
  await opcion.click();
}
