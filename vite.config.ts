import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      // Hot reload would give a route re-imported by a test the last test's components.
      codeSplittingOptions: { addHmr: !process.env.VITEST },
      routeFileIgnorePattern: "__tests__",
      quoteStyle: "double",
      semicolons: true,
    }),
    react(),
    tailwindcss(),
  ],
  resolve: { alias: { "@": `${import.meta.dirname}/src` } },
  // The content policy blocks fonts inlined as data: URLs.
  build: { assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          environment: "jsdom",
          include: ["src/**/*.spec.{ts,tsx}"],
          setupFiles: ["./test/setup.ts"],
          env: { VITE_API_URL: "http://api.test", VITE_OIDC_PROVIDERS: "google,github" },
        },
      },
      {
        extends: true,
        test: { name: "scripts", environment: "node", include: ["scripts/**/*.spec.js"] },
      },
    ],
  },
});
