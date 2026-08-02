import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

// HTTPS local requis pour tester sur un appareil mobile réel via le LAN :
// crypto.randomUUID() n'est exposé que dans un contexte sécurisé (HTTPS ou
// localhost), or un mobile qui rejoint le dev server par IP LAN n'est ni
// l'un ni l'autre. Voir _bmad-output/implementation-artifacts/runbook-verification-mobile.md
const lanHttps = process.env.VITE_LAN_HTTPS === 'true'

// https://vite.dev/config/
export default defineConfig({
  base: '/rit-asc/',
  server: lanHttps ? { host: true } : undefined,
  plugins: [
    react(),
    ...(lanHttps ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'RouteIn',
        short_name: 'RouteIn',
        description: "RouteIn — l'application de planification Local-First, zéro friction.",
        display: 'standalone',
        theme_color: '#FFFFFF',
        background_color: '#F9FAFB',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    globals: true,
  },
})
