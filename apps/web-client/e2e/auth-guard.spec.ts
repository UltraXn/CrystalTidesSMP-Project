import type { Page } from '@playwright/test';
import { test, expect } from './support/test';

const PLAYER_ID = '11111111-1111-4111-8111-111111111111';
const HELPER = ['panel.access', 'tickets.manage'];

/** Signs in without Supabase: the client reads this session from its storage. */
async function signIn(page: Page) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: PLAYER_ID,
    aud: 'authenticated',
    email: 'staff@example.test',
    user_metadata: {},
    app_metadata: {},
    created_at: '2026-01-01T00:00:00Z',
  };
  const session = {
    access_token: 'e2e-access-token',
    refresh_token: 'e2e-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user,
  };
  await page.addInitScript((value) => {
    localStorage.setItem('crystaltides-auth-token', value);
  }, JSON.stringify(session));
  await page.route('**/auth/v1/user', (route) => route.fulfill({ json: user }));
  // The profile says owner on purpose: only the API decides what the panel shows.
  await page.route('**/rest/v1/profiles**', (route) =>
    route.fulfill({ json: { id: PLAYER_ID, role: 'owner', username: 'Staff', avatar_url: null } }),
  );
}

interface FakeApi {
  /** Requests of the panel, in order. */
  asked: string[];
  verified: boolean;
}

/** An API that grants the access of a helper once the code is right. */
async function fakeApi(page: Page): Promise<FakeApi> {
  const api: FakeApi = { asked: [], verified: false };
  const refusal = (code: string) => ({
    status: 403,
    json: { success: false, error: { code, message: code } },
  });
  await page.route(/\/api\/(?!.*\.ts)/, (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api/, '');
    if (/^\/(admin|auth|users|logs|donations|tickets|staff|server\/resources)/.test(path)) {
      api.asked.push(path);
    }
    if (path === '/auth/2fa/verify') {
      api.verified = true;
      return route.fulfill({ json: { success: true, data: { adminToken: 'ignored' } } });
    }
    if (path === '/admin/access') {
      const expiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
      const data = { role: 'helper', permissions: HELPER, mfaVerified: true, expiresAt };
      return route.fulfill(
        api.verified ? { json: { success: true, data } } : refusal('2FA_REQUIRED'),
      );
    }
    if (path === '/tickets/stats') {
      return route.fulfill({ json: { success: true, data: { open: 4, urgent: 1 } } });
    }
    if (path === '/server/resources') {
      return route.fulfill({ json: { success: true, data: { cpu: null, memory: null } } });
    }
    if (path === '/server/status/live') {
      return route.fulfill({ json: { online: true, players: { online: 0, max: 50 } } });
    }
    return route.fulfill({ json: [] });
  });
  return api;
}

const codeInput = (page: Page) =>
  page.getByRole('textbox', { name: 'Código de autenticación 2FA' });
const panel = (page: Page) => page.locator('#admin-sidebar');

async function verify(page: Page) {
  await codeInput(page).fill('123456');
  await page.getByRole('button', { name: 'Verificar Acceso' }).click();
}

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

  test('asks for nothing private before the second factor, and opens after it', async ({
    page,
  }) => {
    await signIn(page);
    const api = await fakeApi(page);
    await page.goto('/admin');

    await expect(codeInput(page)).toBeVisible({ timeout: 15000 });
    await expect(panel(page)).toHaveCount(0);
    expect(new Set(api.asked)).toEqual(new Set(['/admin/access']));

    await verify(page);

    await expect(panel(page)).toBeVisible();
    await expect(page.getByText('Tickets Pendientes')).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Tickets', exact: true })).toBeVisible();
    await expect(panel(page).getByRole('button', { name: 'Usuarios', exact: true })).toHaveCount(0);
    expect(api.asked.filter((path) => /^\/(users|logs|donations)/.test(path))).toEqual([]);
  });

  test('checks the access again on reload, without flashing the panel', async ({ page }) => {
    await signIn(page);
    const api = await fakeApi(page);
    api.verified = true;
    await page.goto('/admin');
    await expect(panel(page)).toBeVisible({ timeout: 15000 });

    api.verified = false;
    api.asked.length = 0;
    await page.reload();

    await expect(codeInput(page)).toBeVisible({ timeout: 15000 });
    await expect(panel(page)).toHaveCount(0);
    expect(new Set(api.asked)).toEqual(new Set(['/admin/access']));
  });

  test('offers only the allowed sections in the mobile bar', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await signIn(page);
    const api = await fakeApi(page);
    api.verified = true;
    await page.goto('/admin');

    const bar = page.getByRole('navigation', { name: /Navegación móvil/ });
    await expect(bar.getByRole('button', { name: 'Staff Hub' })).toBeVisible({ timeout: 15000 });
    await expect(bar.getByRole('button', { name: 'Config' })).toHaveCount(0);
  });
});
