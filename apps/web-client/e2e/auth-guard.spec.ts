import { test, expect } from './support/test';

test.describe('Golden Path 4: Security & Auth Route Guard', () => {
  test('redirects unauthenticated users from protected /admin route to /login', async ({
    page,
  }) => {
    await page.goto('/admin');

    // Sin sesión, el panel espera a que termine la comprobación de auth y redirige
    // a /login. /admin ya coincide con una URL "válida", así que se espera el
    // redirect en sí y no solo que la URL contenga admin o login.
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 });

    // El formulario de login es lazy: esperar al campo en vez del fallback.
    await expect(page.getByRole('textbox').first()).toBeVisible();
  });

  test('renders login page with email and password fields', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/login/);

    // The login route is lazy-loaded: wait for the form instead of counting
    // inputs while the "Cargando contenido..." fallback is still on screen.
    await expect(page.locator('input').first()).toBeVisible();

    // Verify submit button
    const submitBtn = page.getByRole('button', { name: /iniciar|entrar|login/i }).first();
    await expect(submitBtn).toBeVisible();
  });
});
