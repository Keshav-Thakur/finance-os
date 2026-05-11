// Playwright config for finance-os frontend tests
/** @type {import('@playwright/test').PlaywrightTestConfig} */
const config = {
  testDir: './test/e2e',
  timeout: 30 * 1000,
  expect: { timeout: 5000 },
  fullyParallel: false,
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' }
    }
  ],
  use: {
    headless: true,
    baseURL: 'http://localhost:3000'
  },
  webServer: {
    command: 'npm run dev',
    port: 3000,
    timeout: 60 * 1000,
    reuseExistingServer: false
  }
};
module.exports = config;
