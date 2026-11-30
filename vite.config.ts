// @lovable.dev/vite-tanstack-config already includes the TanStack Start,
// React, Tailwind, path-alias, and Nitro plugins. Do not add them again.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Keep Netlify compatibility when that host builds the project. On Cloudflare,
// leave the preset unset so the Lovable wrapper can use its Cloudflare default.
const isNetlify = process.env.NETLIFY === "true";

export default defineConfig({
  // Keep older Chromium/WebView compatibility required by the Android app.
  vite: { build: { target: "chrome72" } },
  tanstackStart: {
    // Use the project's SSR error wrapper.
    server: { entry: "server" },
    spa: { enabled: !isNetlify },
    prerender: { enabled: false },
  },
  ...(isNetlify ? { nitro: { preset: "netlify" } } : {}),
});
