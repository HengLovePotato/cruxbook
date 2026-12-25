import { expect, signInAsDemo, test } from './fixtures';

test('demo climber reviews the dashboard, a project and the pyramid', async ({ page }) => {
  await signInAsDemo(page);
  await expect(page.getByLabel('Weekly streak')).toContainText('weeks');
  await expect(page.getByRole('region', { name: 'Projects' })).toContainText('Cave Exit');

  await page.getByRole('link', { name: /Cave Exit/ }).click();
  await expect(page.getByRole('heading', { name: /Cave Exit/ })).toBeVisible();
  await expect(page.getByTestId('climb-summary')).toContainText('Projecting');
  await expect(page.getByRole('region', { name: 'History' })).toContainText('Attempt');

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Pyramid' })
    .click();
  await expect(page.getByTestId('pyramid-advice')).toContainText(/V\d/);
  await page.getByRole('radio', { name: 'Routes' }).click();
  await expect(page.getByTestId('pyramid-advice')).toContainText(/5\.\d+/);
});

test('a new climber logs a project, sends it on a later session and sees the styles replay', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Name').fill('Robin Tester');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Create account' }).click();

  // New accounts land on Places.
  await expect(page.getByRole('heading', { name: 'Places' })).toBeVisible();
  await page.getByLabel('Name').fill('Granite Hall');
  await page.getByLabel('Area').fill('Leeds');
  await page.getByRole('button', { name: 'Add place' }).click();
  await expect(page.getByRole('heading', { name: /Granite Hall/ })).toBeVisible();

  // Session 1 (yesterday): a new boulder, not sent.
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await page.getByRole('link', { name: '+ Log session' }).click();
  await page.getByLabel('Date').fill(yesterday);
  await page.getByLabel('Energy').selectOption('4');
  await page.getByRole('button', { name: 'Start logging' }).click();
  await expect(page.getByRole('heading', { name: 'Log a climb' })).toBeVisible();
  await page.getByLabel('Name').fill('Orange Overhang');
  await page.getByLabel('Grade').selectOption('V4');
  await page.getByLabel('More tries').click();
  await page.getByLabel('More tries').click();
  await page.getByRole('radio', { name: 'Not yet' }).click();
  await page.getByRole('button', { name: 'Add tick' }).click();
  const firstTick = page.getByTestId('tick-row').filter({ hasText: 'Orange Overhang' });
  await expect(firstTick).toContainText('Attempt');
  await expect(firstTick).toContainText('3 tries');

  // Session 2 (today): send it. It is a send (redpoint), not a flash.
  await page.getByRole('link', { name: '+ Log session' }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();
  await page.getByRole('option', { name: /Orange Overhang/ }).click();
  await page.getByRole('button', { name: 'Add tick' }).click();
  await expect(page.getByTestId('tick-row').filter({ hasText: 'Orange Overhang' })).toContainText(
    'Send',
  );

  // The climb page tells the story.
  await page.getByRole('link', { name: 'Orange Overhang' }).click();
  await expect(page.getByTestId('climb-summary')).toContainText('after 4 tries over 2 sessions');

  // Delete yesterday's attempt: today's send replays into a flash.
  await page.getByRole('region', { name: 'History' }).getByRole('link').first().click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Nothing ticked yet')).toBeVisible();
  await page.goto('/climbs');
  await expect(page.getByRole('link', { name: /Orange Overhang/ })).toContainText('Flash');

  // Dashboard reflects the streak.
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Dashboard' })
    .click();
  await expect(page.getByTestId('streak-current')).toHaveText('1');
});

test('@mobile demo climber navigates with the bottom bar', async ({ page }) => {
  await signInAsDemo(page);
  const nav = page.getByRole('navigation', { name: 'Main mobile' });
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: 'Climbs' }).click();
  await page.getByRole('button', { name: 'Project' }).click();
  await expect(page.getByRole('link', { name: /Anchor's Away/ })).toBeVisible();
  await nav.getByRole('link', { name: 'Sessions' }).click();
  await page.locator('main ul li a').first().click();
  await expect(page.getByRole('heading', { name: 'Log a climb' })).toBeVisible();
  await nav.getByRole('link', { name: 'Pyramid' }).click();
  await expect(page.getByTestId('pyramid-advice')).toBeVisible();
});
