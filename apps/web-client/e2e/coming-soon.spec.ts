import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './support/test';

test.describe('Systems that are not ready yet', () => {
  for (const [path, title] of [
    ['/gacha', 'Gacha de KilluCoins'],
    ['/rankings', 'Rankings globales'],
    ['/map', 'Mapa en tiempo real'],
    ['/verify?token=ABC123', 'Vincular tu cuenta de Minecraft'],
    ['/about-redesign', 'Demo del launcher'],
  ]) {
    test(`${path} says so, and is accessible`, async ({ page }) => {
      const asked: string[] = [];
      page.on('request', (request) => {
        const { pathname } = new URL(request.url());
        if (/\/api\/(gacha|player-stats|minecraft|map)/.test(pathname)) asked.push(pathname);
      });
      await page.goto(path);

      const section = page.getByRole('region', { name: title });
      await expect(section.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(section.getByText('Próximamente')).toBeVisible();
      expect(asked).toEqual([]);

      const audit = await new AxeBuilder({ page })
        .include('#main-content')
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(audit.violations).toEqual([]);
    });
  }

  test('the links to them still work', async ({ page }) => {
    await page.goto('/vote');
    await page.getByRole('link', { name: 'Ver Rankings' }).click();

    await expect(page).toHaveURL(/\/rankings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Rankings globales' })).toBeVisible();

    await page.getByRole('link', { name: 'Volver al Inicio' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});
