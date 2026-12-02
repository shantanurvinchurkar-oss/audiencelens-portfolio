"""Orchestrates a question: route -> calculate -> explain -> verify."""

import threading
import time
from collections import deque

from app.ai import grounding
from app.ai.context import build_packet
from app.ai.providers import Answer, ClaudeProvider, MockProvider, Provider, ProviderError
from app.core.config import get_settings

UNSUPPORTED_HELP = (
    "I can answer questions about this audience's profile, marketing channels, brands, "
    "demographics, growth opportunities, how two segments compare, and how much they overlap."
)


def get_provider() -> Provider:
    s = get_settings()
    if s.anthropic_api_key:
        return ClaudeProvider(s.anthropic_api_key, s.anthropic_model)
    return MockProvider()


def suggestions(segment_name: str | None) -> list[str]:
    who = segment_name or "this audience"
    return [
        f"Summarize {who}",
        f"Which marketing channels should we prioritize for {who}?",
        f"Which brands over-index with {who}?",
        "Where are the biggest growth opportunities?",
        f"How does {who} differ from the total audience?"
        if segment_name
        else "Compare Digital-First Consumers and Value-Conscious Shoppers",
    ]


def ask(
    question: str,
    report_name: str,
    report_segments: tuple[str, ...],
    segment: str,
    history: list[dict],
    provider: Provider | None = None,
) -> dict:
    started = time.perf_counter()
    packet = build_packet(question, report_name, report_segments, segment)
    if packet is None:
        return {
            "status": "unsupported",
            "mode": "none",
            "intent": None,
            "answer": {"facts": [], "recommendations": [], "follow_ups": suggestions(None)[:3]},
            "message": UNSUPPORTED_HELP,
            "metrics": [],
            "grounding": {"checked": 0, "removed": []},
            "elapsed_ms": round((time.perf_counter() - started) * 1000),
        }

    provider = provider or get_provider()
    notice = None
    try:
        answer: Answer = provider.answer(question, packet, history)
        mode = provider.name
    except ProviderError as e:
        answer = MockProvider().answer(question, packet, history)
        mode = "mock"
        notice = f"{e}. Showing the built-in answer from the same calculated metrics."

    facts, removed_f = grounding.check([f.model_dump() for f in answer.facts], packet)
    recs, removed_r = grounding.check([r.model_dump() for r in answer.recommendations], packet)
    if not facts and mode != "mock":
        # Nothing verifiable survived: answer from the templates instead of showing nothing.
        fallback = MockProvider().answer(question, packet, history)
        facts, _ = grounding.check([f.model_dump() for f in fallback.facts], packet)
        mode = "mock"
        notice = (
            "The AI answer could not be verified against the metrics, "
            "so the built-in answer is shown."
        )

    used = {i for st in facts + recs for i in st["metric_ids"]}
    return {
        "status": "ok",
        "mode": mode,
        "intent": packet.intent,
        "audiences": packet.audiences,
        "answer": {"facts": facts, "recommendations": recs, "follow_ups": answer.follow_ups[:3]},
        "message": notice,
        "metrics": [{**mt.as_dict(), "cited": mt.id in used} for mt in packet.metrics],
        "grounding": {
            "checked": len(answer.facts) + len(answer.recommendations),
            "removed": removed_f + removed_r,
        },
        "elapsed_ms": round((time.perf_counter() - started) * 1000),
    }


class RateLimiter:
    """Sliding one-minute window per key (user ID or email), in memory (one API process)."""

    def __init__(self) -> None:
        self._hits: dict[int | str, deque[float]] = {}
        self._lock = threading.Lock()

    def allow(self, user_id: int | str, per_minute: int) -> bool:
        now = time.monotonic()
        with self._lock:
            q = self._hits.setdefault(user_id, deque())
            while q and now - q[0] > 60:
                q.popleft()
            if len(q) >= per_minute:
                return False
            q.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
