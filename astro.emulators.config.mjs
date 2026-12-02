// Emulator variant of the site, for the planner e2e only. Build with
// `npm run build:emu` (mode "emulators" loads .env.emulators). It goes to
// dist-emu/ so the production dist/ never contains emulator config or test hooks.
import base from './astro.config.mjs';

export default { ...base, outDir: './dist-emu' };
