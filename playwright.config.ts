import { defineConfig, devices } from '@playwright/test';
import { STORAGE_STATE } from './src/ui/data/users';

const SAUCE_URL = process.env.SAUCE_BASE_URL ?? 'https://www.saucedemo.com';
const BOOKER_URL = process.env.BOOKER_BASE_URL ?? 'https://restful-booker.herokuapp.com';
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: isCI,
  // Both targets are shared public demo services; one retry in CI absorbs a cold Heroku dyno,
  // and the trace of that retry is kept so a real flake is still visible in the report.
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: isCI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'ui-setup',
      testDir: './tests/ui',
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: SAUCE_URL, testIdAttribute: 'data-test' },
    },
    {
      name: 'ui',
      testDir: './tests/ui',
      dependencies: ['ui-setup'],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: SAUCE_URL,
        testIdAttribute: 'data-test',
        // The saved session cookie lives 10 minutes; the whole UI suite runs well under one.
        // Running with --no-deps later than that reuses an expired session — rerun with the setup project.
        storageState: STORAGE_STATE,
      },
    },
    {
      name: 'api',
      testDir: './tests/api',
      use: {
        baseURL: BOOKER_URL,
        extraHTTPHeaders: { Accept: 'application/json' },
      },
    },
  ],
});
