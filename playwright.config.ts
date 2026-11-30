import { defineConfig, devices } from '@playwright/test';

// Runs against built sites: `npm run build` makes dist/ (browse project) and
// `npm run e2e` makes dist-emu/ (planner project, run inside the emulators).
const phone = { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  projects: [
    {
      name: 'browse',
      testMatch: 'browse.spec.ts',
      use: { ...phone, baseURL: 'http://localhost:4322' },
    },
    {
      name: 'planner',
      testMatch: 'planner.spec.ts',
      use: { ...phone, baseURL: 'http://localhost:4323' },
    },
  ],
  webServer: [
    {
      command: 'npx astro preview --port 4322 --ignore-lock',
      url: 'http://localhost:4322/recipes.json',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'npx astro preview --config astro.emulators.config.mjs --port 4323 --ignore-lock',
      url: 'http://localhost:4323/recipes.json',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
