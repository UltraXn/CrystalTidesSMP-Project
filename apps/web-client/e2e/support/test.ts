import { test as base, expect } from '@playwright/test';

/**
 * Las golden paths no prueban el tutorial de bienvenida: se abre a los 1,5 s para
 * visitantes anónimos y tapa la página en las capturas. Se marca como cerrado antes
 * de cargar la app, igual que cuando el usuario lo cierra (sessionStorage).
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('tutorial_dismissed', 'true');
    });
    // Los errores de la app (p. ej. una ruta que cae en su errorElement) salen en
    // el log de CI, donde el reporte HTML no siempre está a mano.
    page.on('pageerror', (error) => {
      console.log(`[pageerror] ${error.stack ?? error.message}`);
    });
    page.on('console', (message) => {
      // Los fallos de red contra la API/Supabase de mentira son esperables: se omiten.
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        console.log(`[console.error] ${message.text()}`);
      }
    });
    await provide(page);
  },
});

export { expect };
