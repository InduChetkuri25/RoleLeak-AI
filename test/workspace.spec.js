import { test, expect } from '@playwright/test';

test('shows stored assessment results and supports search and export on desktop', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Authorization overview' })).toBeVisible();
  await expect(page.getByText('14 checks passed')).toBeVisible();
  await page.getByRole('button', { name: 'Run policy checks' }).click();
  await expect(page.getByRole('status')).toContainText('14 of 16 policy checks passed');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export report' }).click();
  expect((await download).suggestedFilename()).toMatch(/roleleak-v\d+-report\.json/);
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox', { name: 'Search pages' }).fill('simulator');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Policy simulator' })).toBeVisible();
  await page.getByRole('button', { name: 'Evaluate decision' }).click();
  await expect(page.getByText('Allowed by Workspace read access.')).toBeVisible();
});

test('fits the mobile viewport and opens finding evidence', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Authorization overview' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Findings 2', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Findings', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Details for Restrict cross-tenant report export' }).click();
  await expect(page.getByText('Expected Deny')).toBeVisible();
});

test('persists a corrected policy revision and reports its retest results', async ({ page, request }) => {
  const starting = await (await request.get('/api/workspace')).json();
  await page.goto('/#policies');
  await page.getByRole('button', { name: /Analyst report exports/ }).click();
  await page.getByLabel('Require the same tenant').check();
  await page.getByRole('button', { name: /Editors manage invoices/ }).click();
  await page.getByLabel('Require resource ownership').check();
  await page.getByRole('button', { name: 'Save new version' }).click();
  await expect(page.getByRole('status')).toContainText(`Saved policy version v${starting.version.id + 1}`);
  await page.reload();
  await expect(page.getByText('Version v' + (starting.version.id + 1) + ' · 8 rules')).toBeVisible();
  await page.getByRole('link', { name: 'Policy checks' }).click();
  await page.getByRole('button', { name: 'Run policy checks' }).click();
  await expect(page.getByRole('status')).toContainText('16 of 16 policy checks passed');
  const stale = await request.post('/api/policies', {
    data: { baseVersion: starting.version.id, rules: starting.version.rules },
  });
  expect(stale.status()).toBe(409);
});
