import { defineConfig, devices } from '@playwright/test';

/**
 * Browser smoke tests in WebKit, the engine Safari uses (`npm run test:webkit`), and Firefox
 * (`npm run test:firefox`). Locally they use Playwright's own builds; CI runs WebKit on macOS
 * (closer to real Safari) and Firefox on Linux.
 * Each venue gets its own dev server, so the St James' Park data is served from memory and never
 * written over the committed `public/data`.
 */
export const VENUES = {
  default: 'http://localhost:5180/',
  'st-james-park': 'http://localhost:5181/',
} as const;

// Node's `process`, without pulling @types/node into the app's type check.
const CI = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CI;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: 'test-results',
  // Building a venue and compiling its shaders takes a few seconds, more on a CI runner; Linux CI
  // has no GPU, so Firefox draws in software there and camera flights take far longer.
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'webkit-desktop', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } } },
    { name: 'webkit-iphone', use: { ...devices['iPhone 13'] } },
    // Firefox can't emulate a phone (no isMobile), so its small project is just a phone-sized touch
    // window. Headless Firefox on Linux may refuse WebGL on a GPU-less runner unless forced.
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 }, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } },
    },
    {
      name: 'firefox-phone-size',
      use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 }, hasTouch: true, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true } } },
    },
  ],
  webServer: [
    { command: 'npx vite --port 5180 --strictPort', url: VENUES.default, reuseExistingServer: !CI, timeout: 120_000 },
    {
      command: 'npx vite --port 5181 --strictPort',
      url: VENUES['st-james-park'],
      env: { STADIUM_CONFIG: 'st-james-park' },
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
