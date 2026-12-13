import { bindings, defineConfig } from "cf/config"

export default defineConfig({
  worker: {
    name: "formasi-casn-2026",
    compatibilityDate: "2026-12-05",
    // Only page requests reach the Worker; it fills in the head for links with a query.
    entrypoint: "./worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/*", "!/assets/*", "!/logos/*", "!/og/*", "!/formasi.json"],
    },
    env: {
      ASSETS: bindings.assets(),
      // The share server on the Mac mini (server/index.ts). Same value as OG_ORIGIN in src/lib/meta.ts.
      SHARE_SERVER: bindings.text("https://casn-og.zakiego.com"),
    },
    domains: ["casn.zakiego.com"],
    // Wrangler turned these off because the Worker has a custom domain. Keep them off.
    workersDev: false,
    previewUrls: false,
  },
})
