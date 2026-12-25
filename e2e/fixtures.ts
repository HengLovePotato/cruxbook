import { test as base, expect, type Page } from '@playwright/test';

/** Fails the test on any console error or uncaught page error. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      // Confirm dialogs (delete/remove) are accepted.
      page.on('dialog', (d) => void d.accept());
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signInAsDemo(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@cruxbook.app');
  await page.getByLabel('Password').fill('cruxbook-demo');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /^Hi, / })).toBeVisible();
}
