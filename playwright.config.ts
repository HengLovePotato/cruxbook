import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the built app: the compiled API on :3000 and `vite preview` on
 * :4173 (which proxies /api). Run `npm run build && npm run db:seed` first.
 * Set PW_CHROME_PATH to use an installed Chrome instead of Playwright's Chromium.
 */
const executablePath = process.env.PW_CHROME_PATH;
const launchOptions = executablePath ? { executablePath, args: ['--no-sandbox'] } : {};

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 }, launchOptions },
      grepInvert: /@mobile/,
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], launchOptions },
      grep: /@mobile/,
    },
  ],
  webServer: [
    {
      command: 'npm run start --workspace apps/api',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !process.env.CI,
      env: { AUTH_RATE_LIMIT: '100' },
    },
    {
      command: 'npm run preview --workspace apps/web -- --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
