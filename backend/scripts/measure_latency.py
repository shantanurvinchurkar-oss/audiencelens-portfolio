"""Measure report API latency against a running API (default http://localhost:8000).

Usage: uv run python scripts/measure_latency.py [--base URL] [--rounds N]

Restart the API first to measure cold timings: the first pass hits empty caches, later
passes hit the in-memory payload cache. Prints p50/p95 per phase in milliseconds.
These are server round trips from the same machine, not browser render times.
"""

from __future__ import annotations

import argparse
import statistics
import time

import httpx

AI_QUESTIONS = (
    "Summarize this audience",
    "Which channels should we prioritize?",
    "Which brands over-index?",
    "Who are they?",
    "Where are the growth opportunities?",
    "Compare Digital-First Consumers and Value-Conscious Shoppers",
    "How much do Brand Loyalists and Premium Product Enthusiasts overlap?",
)


def pct(values: list[float], p: float) -> float:
    ordered = sorted(values)
    k = max(0, min(len(ordered) - 1, round(p / 100 * (len(ordered) - 1))))
    return ordered[k]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:8000")
    ap.add_argument("--rounds", type=int, default=20)
    args = ap.parse_args()

    with httpx.Client(base_url=args.base, timeout=30) as c:
        login = c.post("/api/v1/auth/demo-login", json={"role": "analytics_consultant"})
        token = login.raise_for_status().json()["access_token"]
        c.headers["Authorization"] = f"Bearer {token}"
        slug = c.get("/api/v1/reports").json()[0]["slug"]
        segments = [s["key"] for s in c.get(f"/api/v1/reports/{slug}").json()["segments"]]

        def timed(path: str, params: dict | None = None) -> float:
            t = time.perf_counter()
            r = c.get(path, params=params)
            r.raise_for_status()
            return (time.perf_counter() - t) * 1000

        first = timed(f"/api/v1/reports/{slug}/overview")
        cold = [timed(f"/api/v1/reports/{slug}/persona", {"segment": s}) for s in segments]
        warm = [
            timed(f"/api/v1/reports/{slug}/persona", {"segment": s})
            for _ in range(args.rounds)
            for s in segments
        ]
        # Compare: every 2-segment pair uncached, then the full 9-column view repeatedly.
        pairs = [(a, b) for i, a in enumerate(segments) for b in segments[i + 1 :]]
        cmp_cold = [
            timed(f"/api/v1/reports/{slug}/compare", {"segments": [a, b]}) for a, b in pairs
        ]
        full = ["total", *segments][:9]
        cmp_full_first = timed(f"/api/v1/reports/{slug}/compare", {"segments": full})
        cmp_warm = [
            timed(f"/api/v1/reports/{slug}/compare", {"segments": full}) for _ in range(args.rounds)
        ]
        ov_cold = [timed("/api/v1/overlap/pair", {"a": a, "b": b}) for a, b in pairs]
        search = [
            timed("/api/v1/search", {"q": q})
            for _ in range(args.rounds)
            for q in ("gaming", "brand", "digital")
        ]
        # Exports: each format for the total audience and two segments.
        exports: dict[str, list[float]] = {}
        for fmt in ("csv", "xlsx", "pptx"):
            exports[fmt] = []
            for seg in ["total", *segments[:2]]:
                t = time.perf_counter()
                c.get(
                    f"/api/v1/reports/{slug}/export", params={"format": fmt, "segment": seg}
                ).raise_for_status()
                exports[fmt].append((time.perf_counter() - t) * 1000)
        # AI assistant in whatever mode the API runs (mock when no key is set). Kept under
        # the per-minute rate limit: one question per intent, for the total audience.
        mode = c.get("/api/v1/ai/status").json()["mode"]
        ai = []
        for q in AI_QUESTIONS:
            t = time.perf_counter()
            c.post(
                "/api/v1/ai/ask", json={"report": slug, "segment": "total", "question": q}
            ).raise_for_status()
            ai.append((time.perf_counter() - t) * 1000)

    print(f"report: {slug} ({len(segments)} segments)")
    print(f"first overview request (includes store load if cold): {first:.0f} ms")
    print(f"compare, first full {len(full)}-column view: {cmp_full_first:.0f} ms")
    for name, vals in (
        ("persona, uncached", cold),
        ("persona, cached", warm),
        ("compare 2, uncached", cmp_cold),
        (f"compare {len(full)}, cached", cmp_warm),
        ("overlap pair, uncached", ov_cold),
        ("search", search),
        (f"ai ask ({mode})", ai),
        *((f"export {fmt}", vals) for fmt, vals in exports.items()),
    ):
        print(
            f"{name:<24} n={len(vals):<4} p50={statistics.median(vals):.0f} ms  "
            f"p95={pct(vals, 95):.0f} ms  max={max(vals):.0f} ms"
        )


if __name__ == "__main__":
    main()
