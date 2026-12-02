# Performance

All numbers below were measured on 2026-11-30 on the development machine (4 vCPU, 15 GB RAM, cloud container), with the API, database, and web app on the same host and the production web build. They are not measurements of a hosted deployment; free hosting tiers have less CPU and will be slower. Re-run the scripts after deploying before quoting hosted numbers. The free-tier demo at https://audiencelens-pi.vercel.app has not been measured yet: the build environment cannot reach the hosting providers, so no hosted numbers are claimed.

## Target

NFR-1: segment switch p95 under 500 ms on the demo setup (25,000 consumers, warm cache).

**Result: met on this machine.** In the browser, a Persona segment switch (click to new data on screen, measured by the page's own timer) took **p50 116 ms, p95 226 ms, max 229 ms** over 24 switches across all 8 segments. Each segment's first switch is the slow one (about 100 to 230 ms); repeats are served from cache.

## API latency

`backend/scripts/measure_latency.py` (API restarted first, 20 rounds):

| Request | n | p50 | p95 | Max |
|---|---|---|---|---|
| First request after start (loads the dataset into memory) | 1 | | | 706 ms |
| Persona, first request per segment | 8 | 141 ms | 160 ms | 160 ms |
| Persona, repeat (cached) | 160 | 6 ms | 8 ms | 15 ms |
| Compare, 2 segments, first request | 28 | 26 ms | 46 ms | 100 ms |
| Compare, 9 columns, repeat | 20 | 5 ms | 6 ms | 6 ms |
| Overlap pair | 28 | 7 ms | 8 ms | 11 ms |
| Search | 60 | 5 ms | 6 ms | 11 ms |
| AI ask, mock mode | 7 | 12 ms | 35 ms | 35 ms |
| Export CSV | 3 | 72 ms | 217 ms | 217 ms |
| Export Excel | 3 | 87 ms | 146 ms | 146 ms |
| Export PowerPoint | 3 | 94 ms | 153 ms | 153 ms |

AI in Claude mode adds the model's response time; it was not measured because no API key was used.

## Page loads (production build, signed in, warm browser cache)

Median of 5 loads per page (Playwright, desktop viewport):

| Page | First contentful paint | Largest contentful paint |
|---|---|---|
| Home | 68 ms | 68 ms |
| Report overview | 84 ms | 248 ms |
| Persona (Digital-First) | 68 ms | 124 ms |
| Compare | 76 ms | 120 ms |
| Audience Overlap | 80 ms | 80 ms |
| Brands | 64 ms | 192 ms |

Cold load of the Persona page with an empty cache: 23 JavaScript files, **397 KB transferred** (1.3 MB uncompressed).

## Memory

| Process | Peak |
|---|---|
| API after the latency run (dataset in memory, caches warm) | about 232 MB RSS |
| Seeding 25,000 consumers (`python -m app.synthetic.seed`) | 176 MB RSS, 20.6 s |

Both fit a 512 MB free hosting instance, which is the reason seeding runs as its own process before the server starts.

## How to reproduce

```bash
make seed && make api                                  # terminal 1
cd backend && uv run python scripts/measure_latency.py # terminal 2
```

Browser timings come from Playwright scripts that sign in, load each page five times, and switch segments; they are described in [TEST_PLAN.md](TEST_PLAN.md).
