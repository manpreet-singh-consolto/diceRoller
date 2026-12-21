import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleLogApi } from './server.mjs'

// Serve the logging endpoints from the dev/preview server too, so `npm run dev`
// prints rolls and user logs to the runner output just like `npm start`.
function logApi(): Plugin {
  return {
    name: 'dice-log-api',
    configureServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (handleLogApi(req, res)) return
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (handleLogApi(req, res)) return
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), logApi()],
  build: {
    // NOT `dist`: the deployment engine strips "dist"/"build" from the source
    // tarball it packs, so a build output under those names never reaches the
    // release. See the deployment notes in README.md.
    outDir: 'www',
  },
  test: {
    environment: 'jsdom',
    // Force React development builds (React.act) even when the shell has NODE_ENV=production.
    env: { NODE_ENV: 'test' },
    setupFiles: './src/setupTests.ts',
  },
})
