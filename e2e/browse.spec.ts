import { test, expect } from '@playwright/test';

const cards = (page: import('@playwright/test').Page) => page.locator('[data-card]:visible');

test.describe('index', () => {
  test('shows all recipes and filters by text', async ({ page }) => {
    await page.goto('/');
    await expect(cards(page)).toHaveCount(3);
    await page.getByLabel('Search recipes').fill('pao');
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText('Pão de Queijo');
  });

  test('course filter updates the URL and survives reload', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /filters/i }).click();
    await page.getByRole('checkbox', { name: 'side', exact: true }).check();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText('Crispy Smashed Potatoes');
    await expect(page).toHaveURL(/course=side/);
    await page.reload();
    await expect(cards(page)).toHaveCount(1);
    await expect(cards(page).first()).toContainText('Crispy Smashed Potatoes');
  });
});

test.describe('recipe page', () => {
  test('grams toggle converts flour and leaves garlic alone', async ({ page }) => {
    await page.goto('/r/lemon-garlic-roast-chicken/');
    const flour = page.locator('[data-ingredient]', { hasText: 'all-purpose flour' });
    const garlic = page.locator('[data-ingredient]', { hasText: 'garlic' });
    await expect(flour).not.toContainText('≈');
    await page.getByRole('button', { name: 'Show in grams' }).click();
    await expect(flour).toContainText('≈');
    await expect(garlic).toHaveText(/^\s*6 cloves garlic, minced\s*$/);
  });

  test('lists pairing suggestions', async ({ page }) => {
    await page.goto('/r/lemon-garlic-roast-chicken/');
    const pairs = page.getByRole('region', { name: 'Goes well with' });
    await expect(pairs).toContainText('Crispy Smashed Potatoes');
  });

  test('recipe without a photo gets placeholder art', async ({ page }) => {
    await page.goto('/r/pao-de-queijo/');
    await expect(page.locator('[data-placeholder]')).toBeVisible();
  });

  test('theme toggle flips data-theme and persists', async ({ page }) => {
    await page.goto('/r/pao-de-queijo/');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    expect(before === 'light' || before === 'dark').toBe(true);
    await page.getByRole('button', { name: /theme/i }).click();
    const after = before === 'light' ? 'dark' : 'light';
    await expect(html).toHaveAttribute('data-theme', after);
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', after);
  });
});
