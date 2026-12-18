import { realpathSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: process.env.VITE_BASE_PATH || './',
  root: realpathSync(process.cwd()),
  cacheDir: path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'vite-cache', 'beyyine'),
  resolve: {
    preserveSymlinks: false,
  },
  server: {
    fs: {
      strict: false,
    },
  },
  plugins: [react(), tailwindcss()],
})
