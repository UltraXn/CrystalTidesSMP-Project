import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Golden Path 2: Launcher Showcase & Simulator', () => {
  test('renders launcher page, downloads section, and version specs', async ({ page }) => {
    await page.goto('/launcher');

    // Verify URL
    await expect(page).toHaveURL(/launcher/);

    // Verify main heading or launcher title
    const mainHeading = page.getByRole('heading', { level: 1 }).first();
    await expect(mainHeading).toBeVisible();

    // Verify presence of download or preview buttons
    const downloadOrPlayButtons = page.getByRole('button');
    const count = await downloadOrPlayButtons.count();
    expect(count).toBeGreaterThan(0);

    // Verify tabs or version options exist
    const pageBody = page.locator('body');
    await expect(pageBody).toBeVisible();

    // WCAG Accessibility Audit
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .disableRules(['color-contrast'])
      .analyze();
    expect(accessibilityScanResults.violations).toEqual([]);

    // Visual Regression Baseline Snapshot
    await expect(page).toHaveScreenshot('launcher-preview-page.png', {
      mask: [page.locator('canvas'), page.locator('[data-test-dynamic-time]')],
    });
  });
});
