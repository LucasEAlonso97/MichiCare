import { defineConfig, devices } from "@playwright/test";

// Pruebas de pantallas: corren contra el build web (`npm run build:web` con EXPO_BASE_URL=/MichiCare)
// y con Supabase simulado (ver e2e/mock.ts), así no tocan la base real.
export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:4173/MichiCare/",
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "celu",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        // Localmente se puede usar el Chrome instalado (PW_CHROME=/ruta/a/chrome)
        launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
      },
    },
  ],
  webServer: {
    command: "node e2e/serve.mjs",
    url: "http://localhost:4173/MichiCare/",
    reuseExistingServer: !process.env.CI,
  },
});
