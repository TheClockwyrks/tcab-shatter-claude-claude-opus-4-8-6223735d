import { defineConfig } from "vite";

// Relative base so the built site runs when served from the root of any static
// host. Output goes to dist/ with index.html at its root (Vite defaults).
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    target: "es2020",
  },
});
