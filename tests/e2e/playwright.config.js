const {defineConfig, devices} = require("@playwright/test");
const path = require("path");

const PORT = Number(process.env.DOCS_E2E_PORT || 4321);
// Map keploy.io to 127.0.0.1 in Chromium so window.location.hostname is
// "keploy.io" (exercising the real Meta Pixel hostname guard) while every
// external request is intercepted and aborted inside the test.
const BASE_URL = `http://keploy.io:${PORT}`;

module.exports = defineConfig({
  testDir: __dirname,
  outputDir: path.join(__dirname, "test-results"),
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: ["--host-resolver-rules=MAP keploy.io 127.0.0.1"],
        },
      },
    },
  ],
  webServer: {
    command: `node "${path.join(__dirname, "serve-build.js")}"`,
    url: `http://127.0.0.1:${PORT}/docs/`,
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
