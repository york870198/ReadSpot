---
status: accepted
---

# Use a Cloudflare Worker proxy for Taipei Open Data CORS and 60-second caching

Direct browser requests from GitHub Pages to Taipei Open Data (`data.taipei`) and YouBike 2.0 (`tcgbusfs.blob.core.windows.net`) fail CORS because neither endpoint returns a permissive `Access-Control-Allow-Origin` header. Rather than falling back to 15-minute GitHub Actions snapshots or pure mock data, we place a lightweight Cloudflare Worker in front of the live public endpoints to enforce an explicit CORS origin allowlist, cache upstream responses for 60 seconds at the edge, and pair it with a bundled client-side mock fallback snapshot when the worker or upstream is unavailable.

## Considered Options

- **Direct browser fetch**: Rejected after live header verification confirmed CORS failures from GitHub Pages origins.
- **GitHub Actions scheduled static JSON**: Simpler deployment, but 10–15 minute cron granularity weakens the "avoid wasted trips" real-time promise.
- **Cloudflare Worker edge proxy (chosen)**: Free tier, near-real-time 60-second freshness, strict CORS allowlist, and keeps the Vue app 100% static on GitHub Pages.

## Consequences

- The project ships two lightweight artifacts in one repo: the static Vue SPA (deployed to GitHub Pages) and a small Worker script under `worker/` (deployed to Cloudflare Workers).
- Local development and offline review remain zero-dependency via Vite proxy or automatic/manual switch to the bundled fallback snapshot.
- Static transit data (Taipei MRT station coordinates) is bundled as static JSON so no TDX API secrets ever exist in the frontend or Worker.
