import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  testMatch: '*.spec.js',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3210',
    launchOptions: { executablePath: process.env.ROLELEAK_CHROMIUM || undefined },
  },
  webServer: {
    command: 'node server/index.js',
    url: 'http://127.0.0.1:3210/api/health',
    env: { PORT: '3210', HOST: '127.0.0.1', ROLELEAK_DB: ':memory:' },
  },
});
