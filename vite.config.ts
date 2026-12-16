import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Vite 8.4 (Rolldown 1.5) folds shared modules into the entry chunk. Keep the content
        // data in their own chunks, as before the upgrade: they change with every catalog or
        // activity edit, so a separate file lets returning visitors keep the cached entry
        // (and keeps the entry under its 140 KB budget). 2026-12-16.
        codeSplitting: {
          groups: [
            { name: 'books.data', test: /src[\\/]data[\\/]books\.data\.ts/ },
            { name: 'taxonomy', test: /src[\\/]data[\\/](activities\.data|taxonomy|resources)\.ts/ },
          ],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    // Dev server only. Dropped the wildcard 'all' (it defeats Vite's host check).
    // localhost/127.0.0.1 are always allowed; '.manus.computer' keeps the Cowork
    // cloud dev host working. Add another host here if a new dev environment needs it.
    allowedHosts: ['.manus.computer'],
  },
})
