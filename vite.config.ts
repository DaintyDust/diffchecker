import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      // Two pages: the classic UI at / and the Liquid Glass UI at /glass/.
      input: {
        main: path.resolve(import.meta.dirname, 'index.html'),
        glass: path.resolve(import.meta.dirname, 'glass/index.html'),
      },
    },
  },
})
