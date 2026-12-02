import { test, expect } from '@playwright/test';

// These tests use the sample recipes in recipes/ (chicken, potatoes, pão de
// queijo) but don't assume they are the only ones: counts come from /recipes.json,
// so importing more recipes doesn't break them.
type Page = import('@playwright/test').Page;
const cards = (page: Page) => page.locator('[data-card]:visible');
const card = (page: Page, slug: string) => page.locator(`[data-card][data-slug="${slug}"]`);
const index = async (page: Page) =>
  (await (await page.request.get('/recipes.json')).json()) as { slug: string; course: string }[];

test.describe('index', () => {
  test('shows all recipes and filters by text', async ({ page }) => {
    const all = await index(page);
    await page.goto('/');
    await expect(cards(page)).toHaveCount(all.length);
    await page.getByLabel('Search recipes').fill('pao');
    await expect(card(page, 'pao-de-queijo')).toBeVisible();
    await expect(card(page, 'lemon-garlic-roast-chicken')).toBeHidden();
    await expect(card(page, 'crispy-smashed-potatoes')).toBeHidden();
  });

  test('course filter updates the URL and survives reload', async ({ page }) => {
    const sides = (await index(page)).filter((r) => r.course === 'side').length;
    await page.goto('/');
    await page.getByRole('button', { name: /filters/i }).click();
    await page.getByRole('checkbox', { name: 'side', exact: true }).check();
    await expect(cards(page)).toHaveCount(sides);
    await expect(card(page, 'crispy-smashed-potatoes')).toBeVisible();
    await expect(card(page, 'lemon-garlic-roast-chicken')).toBeHidden();
    await expect(page).toHaveURL(/course=side/);
    await page.reload();
    await expect(cards(page)).toHaveCount(sides);
    await expect(card(page, 'crispy-smashed-potatoes')).toBeVisible();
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

  test('grams toggle leaves lines already in grams alone', async ({ page }) => {
    await page.goto('/r/pao-de-queijo/');
    const polvilho = page.locator('[data-ingredient]', { hasText: 'polvilho' });
    await expect(polvilho).not.toHaveAttribute('data-metric');
    await page.getByRole('button', { name: 'Show in grams' }).click();
    await expect(page.locator('[data-ingredient]', { hasText: 'leite' })).toContainText('ml');
    await expect(polvilho).toHaveText(/^\s*500 g de polvilho azedo\s*$/);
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
