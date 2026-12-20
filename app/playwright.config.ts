// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// End-to-end tests against the production build (run `pnpm build` first).
// Locally they use the installed Microsoft Edge, so no browser download is needed;
// CI installs Playwright's Chromium.
import { defineConfig } from '@playwright/test';

const PORT = 4174;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    channel: process.env.CI ? undefined : (process.env.PW_CHANNEL ?? 'msedge'),
    trace: 'retain-on-failure',
    // The app follows the browser language; the tests check the English texts.
    locale: 'en-US',
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
