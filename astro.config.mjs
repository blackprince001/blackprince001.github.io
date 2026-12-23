import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import remarkNormalizePublicPaths from "./src/lib/remark-normalize-public-paths.mjs";

export default defineConfig({
  site: "https://blackprince001.github.io",
  output: "static",
  // Pages linked on screen load in the background, so opening one is immediate.
  prefetch: { prefetchAll: true, defaultStrategy: "viewport" },
  vite: {
    // Only the dev server uses the default cache. Sharing it with build or check swaps the running dev server onto
    // production React, which breaks every interactive figure.
    cacheDir: process.argv.includes("dev") ? undefined : "node_modules/.vite-build",
    build: {
      // Complex Three.js islands share one deliberately lazy chunk. The generated-site
      // audit enforces a stricter raw and gzip budget for every emitted asset.
      chunkSizeWarningLimit: 850,
    },
  },
  markdown: {
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
    },
    processor: unified({
      gfm: true,
      remarkPlugins: [remarkNormalizePublicPaths, remarkMath],
      rehypePlugins: [rehypeKatex],
    }),
  },
  integrations: [mdx(), react(), sitemap()],
});
