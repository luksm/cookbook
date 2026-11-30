import { test, expect } from '@playwright/test';
import { allow, createUser, deleteDocument, getDocument, setDocument, signIn, uniqueEmail, weekPath } from './emulator';
import { weekId } from '../src/lib/week';

// Runs against the emulator build (dist-emu) with the Auth and Firestore
// emulators up: `npm run e2e` wraps this project in `firebase emulators:exec`.
// Each test uses its own user and its own week, so tests can run in parallel.

const CHICKEN = 'lemon-garlic-roast-chicken';

async function allowedUser(): Promise<string> {
  const email = uniqueEmail('cook');
  await createUser(email);
  await allow(email);
  return email;
}

test.describe('auth gate', () => {
  test('signed out: planner and shopping offer Google sign-in', async ({ page }) => {
    await page.goto('/planner/?w=2030-W10');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await page.goto('/shopping/?w=2030-W10');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  });

  test('a signed-in user who is not on the allowlist sees the not-allowed message', async ({ page }) => {
    const email = uniqueEmail('stranger');
    await createUser(email);
    await page.goto('/planner/?w=2030-W10');
    await signIn(page, email);
    await expect(page.getByText("This account isn't allowed to use the planner")).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Monday dinner' })).toHaveCount(0);
  });
});

test.describe('allowed user', () => {
  test('adds the chicken from its page, takes the pairing, and shops for it', async ({ page }) => {
    const email = await allowedUser();
    // The dialog plans into the current week; start it empty.
    await deleteDocument(weekPath(weekId(new Date())));

    await page.goto('/planner/');
    await signIn(page, email);
    await expect(page.getByRole('group', { name: 'Monday dinner' })).toBeVisible();

    await page.goto(`/r/${CHICKEN}/`);
    await page.getByRole('button', { name: '+ Add to planner' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption('mon');
    await dialog.getByLabel('Meal').selectOption('dinner');
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog).toContainText('Added to Monday dinner');

    await page.goto('/planner/');
    const dinner = page.getByRole('group', { name: 'Monday dinner' });
    await expect(dinner.getByRole('link', { name: 'Lemon Garlic Roast Chicken' })).toBeVisible();

    const chip = dinner.getByRole('button', { name: 'Add Crispy Smashed Potatoes' });
    await expect(chip).toBeVisible();
    await chip.click();
    await expect(dinner.getByRole('link', { name: 'Crispy Smashed Potatoes' })).toBeVisible();
    await expect(chip).toHaveCount(0);

    await page.goto('/shopping/');
    const garlic = page.locator('[data-line="garlic"]');
    await expect(garlic).toContainText('8 clove');
    await expect(garlic).toContainText('Lemon Garlic Roast Chicken');
  });

  test('removes an item and adds free text from the planner', async ({ page }) => {
    const week = '2030-W14';
    await setDocument(weekPath(week), {
      days: { thu: { lunch: [{ kind: 'recipe', slug: CHICKEN }] } },
    });
    const email = await allowedUser();
    await page.goto(`/planner/?w=${week}`);
    await signIn(page, email);
    const lunch = page.getByRole('group', { name: 'Thursday lunch' });
    await expect(lunch.getByRole('link', { name: 'Lemon Garlic Roast Chicken' })).toBeVisible();
    await lunch.getByRole('button', { name: 'Remove Lemon Garlic Roast Chicken' }).click();
    await expect(lunch.getByRole('link')).toHaveCount(0);

    await lunch.getByRole('button', { name: '+ add' }).click();
    await lunch.getByRole('textbox').fill('leftovers');
    await lunch.getByRole('textbox').press('Enter');
    await expect(lunch).toContainText('leftovers');
  });

  test('a shopping tick-off persists across reload', async ({ page }) => {
    const week = '2030-W11';
    await setDocument(weekPath(week), {
      days: { tue: { dinner: [{ kind: 'recipe', slug: CHICKEN }] } },
    });
    const email = await allowedUser();
    await page.goto(`/shopping/?w=${week}`);
    await signIn(page, email);
    const box = page.getByRole('checkbox', { name: /^garlic/ });
    await expect(box).not.toBeChecked();
    await box.check();
    await expect
      .poll(async () => ((await getDocument(weekPath(week))) as { shopping?: { checked?: string[] } })?.shopping?.checked)
      .toEqual(['garlic']);
    await page.reload();
    await expect(page.getByRole('checkbox', { name: /^garlic/ })).toBeChecked();

    await page.getByLabel('Add item').fill('kitchen roll');
    await page.getByLabel('Add item').press('Enter');
    await expect(page.getByRole('checkbox', { name: 'kitchen roll' })).toBeVisible();
  });

  test('a planned recipe that was deleted is flagged on both pages', async ({ page }) => {
    const week = '2030-W12';
    await setDocument(weekPath(week), {
      days: { wed: { lunch: [{ kind: 'recipe', slug: 'deleted-recipe' }] } },
    });
    const email = await allowedUser();
    await page.goto(`/planner/?w=${week}`);
    await signIn(page, email);
    await expect(page.getByRole('group', { name: 'Wednesday lunch' })).toContainText(
      'Recipe no longer in the cookbook',
    );
    await page.goto(`/shopping/?w=${week}`);
    const banner = page.getByRole('status').filter({ hasText: 'no longer in the cookbook' });
    await expect(banner).toContainText('deleted-recipe');
  });

  test('next week from 2026-W53 is 2027-W01', async ({ page }) => {
    const email = await allowedUser();
    await page.goto('/planner/?w=2026-W53');
    await signIn(page, email);
    await page.getByRole('link', { name: 'Next week' }).click();
    await expect(page).toHaveURL(/[?&]w=2027-W01\b/);
    await expect(page.getByRole('group', { name: 'Monday dinner' })).toBeVisible();
  });
});
