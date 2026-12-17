import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const backend = 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The backend has no CORS headers, so the browser talks to it through Vite
    proxy: {
      // As an object, this keeps the address in the browser as the host. The links
      // Django builds then lead back here, such as the one Stripe returns students to.
      '/api': { target: backend },
      '/media': backend,
      '/ws': { target: backend, ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/testSetup.ts',
    testTimeout: 15000,
  },
})
