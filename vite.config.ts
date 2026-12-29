import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "web",
  base: "./",
  build: { outDir: "../dist", emptyOutDir: true, target: "es2022" },
  server: { host: true },
});
