import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Target Chrome 80 (Android 9+ WebView) — transpiles ES2021 syntax
    // like ??=, ||=, &&= down to compatible equivalents via esbuild.
    target: ['chrome80', 'es2019'],
  },
})
