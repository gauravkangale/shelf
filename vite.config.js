import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/world-briefing/world': { target: 'https://feeds.bbci.co.uk', changeOrigin: true, secure: true, rewrite: () => '/news/world/rss.xml' },
      '/api/world-briefing/economy': { target: 'https://feeds.bbci.co.uk', changeOrigin: true, secure: true, rewrite: () => '/news/business/rss.xml' },
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      }
    }
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        login: resolve(__dirname, 'login.html'),
      },
    },
  },
})
