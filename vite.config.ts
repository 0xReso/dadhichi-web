import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// @ts-expect-error Plain JavaScript, because the app has no Node type definitions.
import { page } from './scripts/page-plugin.mjs'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), page()],
})
