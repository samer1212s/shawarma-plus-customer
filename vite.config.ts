// @lovable.dev/vite-tanstack-config already includes the TanStack Start,
// React, Tailwind, path-alias, and Nitro plugins. Do not add them again.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Netlify provides NETLIFY=true during its build. Its Nitro serverless output
// must not use TanStack's SPA prerender preview server (dist/server/server.js).
// Keep SPA mode enabled for local/Capacitor Android builds.
const isNetlify = process.env.NETLIFY === "true";

export default defineConfig({
  // Keep older Chromium/WebView compatibility required by the Android app.
  vite: { build: { target: "chrome72" } },
  tanstackStart: {
    spa: { enabled: !isNetlify },
    prerender: { enabled: false },
  },
  // Netlify serves the SSR app through a Nitro function.
  nitro: { preset: "netlify" },
});
