import { defineConfig } from "@playwright/test";

const PORT = 3117;

// Runs against the production build, so `npm run build` goes first. It uses the
// Chrome already on the machine (GitHub's runners have it), so no browser is
// downloaded. Playwright opens it with a new, empty profile.
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A crash that comes and goes is still a crash, so nothing is tried twice.
  retries: 0,
  workers: 4,
  timeout: 120_000,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    locale: "en-US",
    viewport: { width: 1280, height: 900 },
    serviceWorkers: "block",
  },
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}/robots.txt`,
    reuseExistingServer: false,
  },
});
