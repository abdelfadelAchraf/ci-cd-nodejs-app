import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    channel: process.env.BROWSER_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
});
