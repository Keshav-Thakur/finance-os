const { test, expect } = require('@playwright/test');
const path = require('path');

test('upload wizard posts mapping and rows', async ({ page }) => {
  let captured = null;
  // Intercept upload-csv POST and respond with mocked job
  await page.route('**/upload-csv', async (route) => {
    const req = route.request();
    const postData = await req.postData();
    try {
      captured = JSON.parse(postData);
    } catch (e) {
      captured = null;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ job_id: 'job-test-1', rows: captured?.rows?.length || 0, status: 'staged', out_path: '/tmp/job-test-1.jsonl' })
    });
  });

  await page.goto('http://localhost:3000/upload');
  // set file input
  const input = await page.getByTestId('csv-file-input');
  const sample = path.resolve(process.cwd(), '../data/hdfc_sample.csv');
  await input.setInputFiles(sample);

  // wait for mapping UI to appear
  await page.getByTestId('upload-wizard').waitFor();

  // commit and wait for mock response via dialog
  const dialogPromise = page.waitForEvent('dialog');
  await page.click('text=Commit');
  const dialog = await dialogPromise;
  await dialog.accept();

  // assertions on captured payload
  expect(captured).not.toBeNull();
  expect(captured).toHaveProperty('mappings');
  expect(captured).toHaveProperty('rows');
  expect(Array.isArray(captured.rows)).toBe(true);
  expect(captured.rows.length).toBeGreaterThan(0);
});
