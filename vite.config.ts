import { isAbsolute, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "tailwindcss";
import { defineConfig } from "vitest/config";
import tailwindConfig from "./tailwind.config";

const entries = {
  index: resolve(__dirname, "src/index.ts"),
  styles: resolve(__dirname, "src/styles-entry.ts")
};

const external = (id: string) =>
  !id.startsWith(".") && !isAbsolute(id) && !id.startsWith("\0");

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [tailwindcss({ config: tailwindConfig })]
    }
  },
  build: {
    target: "es2020",
    sourcemap: false,
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: entries,
      cssFileName: "dropkit"
    },
    rollupOptions: {
      external,
      output: [
        {
          format: "es",
          entryFileNames: "[name].js",
          chunkFileNames: "chunks/[name]-[hash].js",
          banner: '"use client";',
          exports: "named"
        },
        {
          format: "cjs",
          entryFileNames: "[name].cjs",
          chunkFileNames: "chunks/[name]-[hash].cjs",
          banner: '"use client";',
          exports: "named"
        }
      ]
    }
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    clearMocks: true
  }
});
