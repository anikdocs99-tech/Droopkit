import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vite";
import tailwindConfig from "./tailwind.playground.config";

export default defineConfig({
  root: resolve(__dirname, "playground"),
  plugins: [react()],
  css: {
    postcss: {
      plugins: [tailwindcss({ config: tailwindConfig })]
    }
  },
  resolve: {
    alias: {
      "dropkit-react": resolve(__dirname, "src/index.ts")
    },
    dedupe: ["react", "react-dom"]
  },
  server: {
    port: 5173,
    strictPort: false,
    fs: {
      allow: [resolve(__dirname)]
    }
  },
  build: {
    outDir: resolve(__dirname, "playground-dist"),
    emptyOutDir: true,
    sourcemap: true
  }
});
