import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against `wrangler pages dev` with a fresh local D1.
// Phones and tablets are emulated in Chromium (touch + mobile viewport);
// install WebKit (`npx playwright install webkit`) and change browserName
// below to also test real Safari behaviour.
const PORT = 8799;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command:
      `node -e "require('fs').rmSync('.wrangler/e2e',{recursive:true,force:true})" && npx vite build && ` +
      `npx wrangler pages dev dist --port ${PORT} --d1 DB=bikubiku-learn-e2e --persist-to .wrangler/e2e --compatibility-date=2026-11-01 ` +
      // throwaway test credentials, used only by this local test server
      `--binding SHARED_PASSWORD=e2e-shared-pw --binding INSTRUCTOR_USERNAME=e2e-teacher --binding INSTRUCTOR_PASSWORD=e2e-instructor-pw`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 850 } } },
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'ipad', use: { ...devices['iPad Pro 11'], browserName: 'chromium' } },
  ],
});
