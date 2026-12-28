import { defineConfig } from "vitest/config";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import tailwind from "@tailwindcss/vite";
const hash = createHash("sha256")
  .update(readFileSync("../02-input-assets/data/manifest.json"))
  .digest("hex");
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/zrender/")) return "renderer";
          if (id.includes("/node_modules/echarts/")) return "charts";
          if (id.includes("/node_modules/react")) return "react";
        },
      },
    },
  },
  base: "./",
  define: {
    SERVICE_HASH: JSON.stringify(
      createHash("sha256")
        .update(
          readFileSync("../02-input-assets/service-data/service-manifest.json"),
        )
        .digest("hex"),
    ),
    MANIFEST_HASH: JSON.stringify(hash),
  },
  plugins: [tailwind()],
  test: { include: ["tests/{unit,integration}/**/*.test.ts"] },
});
