import { defineConfig } from 'vitest/config';

// Emulator-backed tests; run through `npm run test:rules`.
export default defineConfig({
  test: {
    include: ['tests/rules.test.ts', 'tests/planner-store.test.ts'],
    // Keep firebase/* on one module graph (avoids ESM/CJS duplicate component registries).
    server: { deps: { inline: [/firebase/] } },
    fileParallelism: false,
    testTimeout: 20000,
  },
});
