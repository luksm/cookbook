import { defineConfig, devices } from '@playwright/test';

// Runs against the built site: `npm run build` first, then `npm run e2e`.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4322' },
  projects: [
    {
      name: 'phone',
      use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } },
    },
  ],
  webServer: {
    command: 'npx astro preview --port 4322 --ignore-lock',
    url: 'http://localhost:4322/recipes.json',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
