import { fileURLToPath } from "node:url";
import solid from "@solidjs/vite-plugin";
import { prerender } from "prerender-crawler/vite";
import { defineConfig } from "vite";

// Builds use "/" today; BASE_PATH stays as the build-time prefix in case
// a sub-path host returns (DESIGN.md §"Tech stack").
const basePath = (process.env.BASE_PATH || "").replace(/\/+$/, "");

// Public pages plus the /app shell. Deep links into /app/* reach the
// shell through 404.html (scripts/post-build.sh, §11b).
const routes = ["/", "/privacy", "/terms", "/app"];
const pages = routes.map((route) => ({
  path: basePath + route,
  filename: route === "/" ? "index.html" : `${route.slice(1)}/index.html`,
}));

export default defineConfig({
  base: `${basePath}/`,
  resolve: {
    alias: { "~": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  plugins: [
    // `renderMode: "async"` waits for every <Loading> boundary, so each
    // prerendered page is one complete document.
    solid({
      start: { clientSetup: "./src/client-setup.ts", renderMode: "async" },
      ssr: true,
    }),
    prerender({
      mode: "static",
      pages,
      // Only the listed pages are written; crawled links are not followed.
      filter: () => false,
    }),
  ],
  server: { port: 3000 },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
