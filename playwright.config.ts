import fs from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const hasSystemEdge =
  process.platform === "win32" &&
  fs.existsSync("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(hasSystemEdge ? { channel: "msedge" as const } : {}),
      },
    },
  ],
  webServer: {
    command: "npx next start -H 127.0.0.1 -p 3100",
    url: "http://127.0.0.1:3100/api/health",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
