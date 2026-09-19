import { defineConfig } from "@playwright/test";

// E2E SMOKE (v0.19.4 §26) — runs the real app via `next dev` on a dedicated
// port (3101) in demo mode, so the public demo session makes every route
// reachable without credentials. Kept out of `bun test`; run explicitly:
//   bunx playwright test
export default defineConfig({
  testDir: "./e2e",
  // *.e2e.ts so `bun test` (which collects *.spec.*) never picks these up;
  // this suite runs only through `bunx playwright test`.
  testMatch: "**/*.e2e.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3101",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "bunx next dev -p 3101",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: true,
    timeout: 180_000,
    env: {
      LEADOS_DEMO: "true",
      NODE_OPTIONS: "--max-old-space-size=1024",
    },
  },
});
