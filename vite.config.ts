import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { offline } from './offline/plugin'

export default defineConfig({
  // Relative, so that the build also works in a subfolder (GitHub Pages)
  base: './',
  plugins: [react(), tailwindcss(), offline()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
