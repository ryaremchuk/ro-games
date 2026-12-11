/// <reference types="vitest/config" />
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Deployed to GitHub Pages at https://ryaremchuk.github.io/ro-games/,
// so every asset lives under the /ro-games/ base path.
const BASE = '/ro-games/'

export default defineConfig({
  base: BASE,
  define: { __RO_RELEASE__: JSON.stringify(randomUUID()) },
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false, // Registration and activation are managed by the app.
      // Icons are generated from public/ro-star.png (see pwa-assets.config.ts).
      pwaAssets: { config: true, overrideManifestIcons: true, injectThemeColor: false },
      manifest: {
        name: 'Ro Games',
        short_name: 'Ro Games',
        description: 'Fun games for kids',
        lang: 'en',
        theme_color: '#f8e7ca',
        background_color: '#f8e7ca',
        display: 'standalone',
      },
      injectManifest: {
        globPatterns: ['**/*'],
        globIgnores: ['**/*.map'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      integration: {
        beforeBuildServiceWorker({ injectManifest }) {
          // The glob already includes the final manifest and generated icons.
          injectManifest.additionalManifestEntries = []
          // Reject stale HTML or an error page returned with HTTP 200 during a deploy.
          injectManifest.manifestTransforms = [
            (entries) => ({
              manifest: entries.map((entry) => ({
                ...entry,
                integrity: `sha256-${createHash('sha256')
                  .update(readFileSync(resolve(injectManifest.globDirectory!, entry.url)))
                  .digest('base64')}`,
              })),
              warnings: [],
            }),
          ]
        },
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Unit tests live in src/. Keep Vitest out of e2e/ — those are Playwright
    // specs (they import @playwright/test and can't run under the Vitest runner).
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
})
