import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset URLs keep the built site portable: it works from a domain
  // root, a subfolder (GitHub Pages), or a local static server without edits.
  base: './',
  plugins: [react()],
})
