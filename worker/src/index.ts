export interface Env {
  ALLOWED_ORIGINS: string
  CACHE_TTL_SECONDS?: string
}

const TPML_SEATS_URL = 'https://seat.tpml.edu.tw/sm/service/getAllArea'
const YOUBIKE_URL =
  'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json'

interface RawYouBikeStation {
  sno: string
  sna: string
  sarea: string
  ar: string
  act: string
  mday: string
  updateTime: string
  Quantity: number
  available_rent_bikes: number
  available_return_bikes: number
  latitude: number
  longitude: number
}

function resolveCorsOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin')
  if (!origin) return null
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return allowed.includes(origin) ? origin : null
}

function buildHeaders(corsOrigin: string | null, cacheTtl: number): Headers {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': `public, max-age=${cacheTtl}, s-maxage=${cacheTtl}`,
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  })
  if (corsOrigin) {
    headers.set('Access-Control-Allow-Origin', corsOrigin)
    headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type')
  }
  return headers
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    // Use a clean GET without custom Accept headers; TPML gateway rejects explicit Accept: application/json
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`)
    }
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.toLowerCase().includes('json')) {
      throw new Error(`Upstream returned non-JSON content-type (${contentType || 'unknown'})`)
    }
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const corsOrigin = resolveCorsOrigin(request, env)
    const cacheTtl = Math.max(30, Number(env.CACHE_TTL_SECONDS || 60))

    if (request.method === 'OPTIONS') {
      if (!corsOrigin) {
        return new Response('Forbidden origin', { status: 403 })
      }
      return new Response(null, { status: 204, headers: buildHeaders(corsOrigin, cacheTtl) })
    }

    if (request.method !== 'GET') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: buildHeaders(corsOrigin, 0),
      })
    }

    if (url.pathname === '/api/health') {
      return new Response(
        JSON.stringify({ ok: true, service: 'readspot-proxy', now: new Date().toISOString() }),
        { status: 200, headers: buildHeaders(corsOrigin, 0) },
      )
    }

    if (url.pathname !== '/api/seats' && url.pathname !== '/api/youbike') {
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: buildHeaders(corsOrigin, 0),
      })
    }

    // Check Cloudflare edge cache first
    const cache = caches.default
    const cacheKey = new Request(url.origin + url.pathname, { method: 'GET' })
    const cached = await cache.match(cacheKey)
    if (cached) {
      const headers = buildHeaders(corsOrigin, cacheTtl)
      headers.set('X-ReadSpot-Cache', 'HIT')
      return new Response(cached.body, { status: cached.status, headers })
    }

    try {
      let payload: unknown
      if (url.pathname === '/api/seats') {
        const rawAreas = await fetchJsonWithTimeout(TPML_SEATS_URL)
        payload = {
          fetchedAt: new Date().toISOString(),
          source: 'Taipei Public Library (OGDL)',
          areas: rawAreas,
        }
      } else {
        const rawStations = (await fetchJsonWithTimeout(YOUBIKE_URL)) as RawYouBikeStation[]
        // Trim payload to essential fields (~75% bandwidth reduction for mobile users)
        const slimStations = rawStations
          .filter((s) => s.act === '1' && Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
          .map((s) => ({
            sno: s.sno,
            sna: s.sna,
            sarea: s.sarea,
            ar: s.ar,
            mday: s.mday,
            totalDocks: s.Quantity,
            availableRentBikes: s.available_rent_bikes,
            availableReturnDocks: s.available_return_bikes,
            lat: s.latitude,
            lng: s.longitude,
          }))
        payload = {
          fetchedAt: new Date().toISOString(),
          source: 'Taipei Open Data YouBike 2.0 (OGDL)',
          stations: slimStations,
        }
      }

      const body = JSON.stringify(payload)
      const cacheResponse = new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${cacheTtl}, s-maxage=${cacheTtl}`,
        },
      })
      ctx.waitUntil(cache.put(cacheKey, cacheResponse))

      const clientHeaders = buildHeaders(corsOrigin, cacheTtl)
      clientHeaders.set('X-ReadSpot-Cache', 'MISS')
      return new Response(body, { status: 200, headers: clientHeaders })
    } catch (err) {
      return new Response(
        JSON.stringify({
          error: 'Upstream open-data service temporarily unavailable',
          detail: err instanceof Error ? err.message : 'Unknown error',
        }),
        { status: 502, headers: buildHeaders(corsOrigin, 0) },
      )
    }
  },
}
