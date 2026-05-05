import { test, expect } from '@playwright/test';

test('main nav visible and dashboard loads (smoke)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error' || /fatal/i.test(msg.text())) errors.push(msg.text());
  });

  // Mock API responses to avoid external dependencies
  await page.route('**/api/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  );

  await page.goto('/');
  await expect(page.locator('nav')).toBeVisible();
  await expect(page).not.toHaveTitle(/Error|404/);
  expect(errors).toHaveLength(0);
});

test('upload wizard loads (smoke)', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error' || /fatal/i.test(msg.text())) errors.push(msg.text());
  });

  await page.route('**/api/**', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  );

  await page.goto('/upload');
  // adjust selector to match app; check common targets
  await expect(page.locator('form#upload, [data-testid="upload-wizard"]').first()).toBeVisible();
  expect(errors).toHaveLength(0);
});
