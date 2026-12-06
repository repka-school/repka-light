import { defineConfig } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testDir: ".",
  testMatch: "demo.spec.ts",
  outputDir: "../.e2e/leaderboard",
  use: { baseURL: "http://127.0.0.1:5175/" },
  webServer: {
    cwd: path.join(import.meta.dirname, ".."),
    command: "make leaderboard",
    url: "http://127.0.0.1:8787/board?period=day",
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
