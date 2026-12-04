/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Auf GitHub Pages liegt die App in einem Unterordner (/<repo-name>/).
// Der Workflow setzt BASE_PATH automatisch; lokal ist es "/".
const base = process.env.BASE_PATH || '/'

const version = `${new Date().toISOString().slice(0, 10)} · ${(process.env.GITHUB_SHA ?? 'lokal').slice(0, 7)}`

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        name: 'Türkisch lernen – bis A1',
        short_name: 'Türkçe',
        description: 'Türkisch spielerisch lernen – 20 Minuten am Tag.',
        lang: 'de',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fffaf5',
        theme_color: '#d62839',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,json}'],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
