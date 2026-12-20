import { test as base, expect } from '@playwright/test';

/**
 * Las golden paths no prueban el tutorial de bienvenida: se abre a los 1,5 s para
 * visitantes anónimos y tapa la página en las capturas. Se marca como cerrado antes
 * de cargar la app, igual que cuando el usuario lo cierra (sessionStorage).
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('tutorial_dismissed', 'true');
    });
    await use(page);
  },
});

export { expect };
