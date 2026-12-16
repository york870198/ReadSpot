import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const DEV_UPSTREAMS: Record<string, string> = {
  '/dev-proxy/tpml-seats': 'https://seat.tpml.edu.tw/sm/service/getAllArea',
  '/dev-proxy/youbike':
    'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json',
}

/**
 * Local dev middleware that fetches Taipei Open Data with clean server-side GET requests
 * (matching the Cloudflare Worker behavior without forwarding browser Referer/Accept headers
 * that TPML's gateway rejects).
 */
function readspotDevProxyPlugin(): Plugin {
  return {
    name: 'readspot-dev-proxy',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url || '').split('?')[0]
        const targetUrl = DEV_UPSTREAMS[path]
        if (!targetUrl) {
          next()
          return
        }

        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 8000)
        try {
          const upstream = await fetch(targetUrl, { signal: controller.signal })
          const contentType = upstream.headers.get('content-type') || ''
          const body = await upstream.text()

          if (!upstream.ok || !contentType.toLowerCase().includes('json')) {
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(
              JSON.stringify({
                error: `Upstream returned non-JSON or error status (${upstream.status})`,
              }),
            )
            return
          }

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(body)
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Upstream fetch failed',
            }),
          )
        } finally {
          clearTimeout(timer)
        }
      })
    },
  }
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/ReadSpot/' : '/',
  plugins: [vue(), tailwindcss(), readspotDevProxyPlugin()],
  server: {
    port: 5173,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/tests/**/*.spec.ts'],
  },
}))
