"""Answer providers. Both turn a metric packet into the same answer shape:

    {"facts": [{"text", "metric_ids"}], "recommendations": [{"text", "metric_ids"}],
     "follow_ups": [str]}

MockProvider writes template answers from the packet, so the assistant works with no
API key. ClaudeProvider asks Claude to explain the packet, with structured JSON output.
"""

import json
import logging
from typing import Protocol

import anthropic
from pydantic import BaseModel, Field, ValidationError

from app.ai.context import Metric, Packet, fmt

log = logging.getLogger(__name__)

FOLLOW_UPS = {
    "summary": [
        "Which channels should we prioritize?",
        "Which brands over-index?",
        "Who are they?",
    ],
    "channels": [
        "Summarize this audience",
        "Which brands over-index?",
        "Where are the growth opportunities?",
    ],
    "compare": ["Which channels should we prioritize?", "How much do these audiences overlap?"],
    "brands": ["Which channels should we prioritize?", "Summarize this audience"],
    "demographics": ["Which channels should we prioritize?", "Where are the growth opportunities?"],
    "overlap": ["Compare these two segments", "Summarize this audience"],
    "opportunities": ["Which channels should we prioritize?", "Which brands over-index?"],
}


class Statement(BaseModel):
    text: str = Field(max_length=600)
    metric_ids: list[str]


class Answer(BaseModel):
    facts: list[Statement]
    recommendations: list[Statement]
    follow_ups: list[str]


class ProviderError(RuntimeError):
    """The provider could not produce an answer; the caller falls back to the mock."""


class Provider(Protocol):
    name: str

    def answer(self, question: str, packet: Packet, history: list[dict]) -> Answer: ...


# ------------------------------------------------------------------------------ mock


def _pairs(packet: Packet) -> list[tuple[str, Metric, Metric]]:
    """(label, share metric, index metric) for behaviors listed as share + index."""
    shares = {
        mt.label.removesuffix(": share of audience"): mt
        for mt in packet.metrics
        if mt.label.endswith(": share of audience")
    }
    out = []
    for mt in packet.metrics:
        if mt.label.endswith(": index"):
            label = mt.label.removesuffix(": index")
            if label in shares and shares[label].audience == mt.audience:
                out.append((label, shares[label], mt))
    return out


def _find(packet: Packet, label: str, audience: str | None = None) -> Metric | None:
    return next(
        (
            mt
            for mt in packet.metrics
            if mt.label == label and (audience is None or mt.audience == audience)
        ),
        None,
    )


def _st(text: str, *metrics: Metric | None) -> Statement:
    return Statement(text=text, metric_ids=[mt.id for mt in metrics if mt])


def _likely(index: Metric) -> str:
    v = index.value or 100
    if v >= 100:
        return f"{v - 100:.0f}% more likely than average"
    return f"{100 - v:.0f}% less likely than average"


class MockProvider:
    """Deterministic, template-based answers. Free, offline, and always grounded."""

    name = "mock"

    def answer(self, question: str, packet: Packet, history: list[dict]) -> Answer:
        facts: list[Statement] = []
        recs: list[Statement] = []
        aud = packet.metrics[0].audience if packet.metrics else "This audience"
        size = _find(packet, "Audience size")
        share = _find(packet, "Share of all consumers")
        prop = _find(packet, "Purchase propensity index")
        if size and share and packet.intent not in ("compare", "overlap"):
            facts.append(
                _st(
                    f"{aud} has {size.display()} consumers ({share.display()} of all consumers).",
                    size,
                    share,
                )
            )
        if prop:
            word = (
                "above"
                if (prop.value or 100) >= 105
                else "below"
                if (prop.value or 100) <= 95
                else "in line with"
            )
            facts.append(
                _st(
                    f"Average purchase propensity is {word} the population (index {prop.display()}).",
                    prop,
                )
            )

        pairs = _pairs(packet)
        if packet.intent == "channels":
            for label, s, i in pairs[:4]:
                facts.append(
                    _st(
                        f"{label}: {s.display()} of the audience, index {i.display()} ({_likely(i)}).",
                        s,
                        i,
                    )
                )
            low = [p for p in pairs if (p[2].value or 100) < 100][-2:]
            for label, _s, i in low:
                facts.append(_st(f"{label} is weaker: index {i.display()}.", i))
            if pairs:
                top = " and ".join(f'"{p[0]}"' for p in pairs[:2])
                recs.append(
                    _st(
                        f"Lead with {top}: the channels this audience over-indexes on most.",
                        *(p[2] for p in pairs[:2]),
                    )
                )
            if low:
                recs.append(_st(f'Deprioritize "{low[-1][0]}" for this audience.', low[-1][2]))
        elif packet.intent in ("summary", "opportunities", "demographics"):
            for label, s, i in pairs[:5]:
                facts.append(
                    _st(
                        f"{label}: {s.display()} of the audience vs. {fmt(s.reference, 'percent')} of all consumers (index {i.display()}).",
                        s,
                        i,
                    )
                )
            chars = [
                mt
                for mt in packet.metrics
                if mt.label.endswith(": index")
                and ":" in mt.label.removesuffix(": index")
                and mt not in [p[2] for p in pairs]
            ]
            for c in chars[:2]:
                facts.append(
                    _st(
                        f"Demographic skew: {c.label.removesuffix(': index')} (index {c.display()}).",
                        c,
                    )
                )
            if pairs and packet.intent == "demographics":
                recs.append(
                    _st(
                        f'Choose creative, talent, and placements that fit the strongest skew: "{pairs[0][0]}".',
                        pairs[0][2],
                    )
                )
            elif pairs:
                recs.append(
                    _st(
                        f'Build messaging around "{pairs[0][0]}", this audience\'s strongest signal.',
                        pairs[0][2],
                    )
                )
            if packet.intent == "opportunities" and len(pairs) > 1:
                recs.append(
                    _st(
                        "Test the top over-indexing behaviors as targeting signals before scaling spend.",
                        pairs[1][2],
                    )
                )
        elif packet.intent == "brands":
            bdis = [mt for mt in packet.metrics if mt.label.endswith("(BDI)")]
            for b in bdis[:4]:
                facts.append(
                    _st(f"{b.label.split(':')[0]} has a BDI of {b.display()} in {b.audience}.", b)
                )
            if bdis:
                weakest = bdis[-1]
                facts.append(
                    _st(
                        f"The weakest brand here is {weakest.label.split(':')[0]} (BDI {weakest.display()}).",
                        weakest,
                    )
                )
                recs.append(
                    _st(
                        f"Consider {bdis[0].label.split(':')[0]} for partnerships or co-marketing with this audience.",
                        bdis[0],
                    )
                )
        elif packet.intent == "compare":
            sizes = [mt for mt in packet.metrics if mt.label == "Audience size"]
            if len(sizes) == 2:
                facts.append(
                    _st(
                        f"{sizes[0].audience} has {sizes[0].display()} consumers; {sizes[1].audience} has {sizes[1].display()}.",
                        *sizes,
                    )
                )
            idx = [mt for mt in packet.metrics if mt.label.endswith(": index")]
            for a, b in list(zip(idx[0::2], idx[1::2], strict=False))[:4]:
                facts.append(
                    _st(
                        f"{a.label.removesuffix(': index')}: index {a.display()} for {a.audience} vs. {b.display()} for {b.audience}.",
                        a,
                        b,
                    )
                )
            if len(idx) >= 2:
                recs.append(
                    _st(
                        "Use the largest differences above to tailor creative for each audience rather than one shared message.",
                        idx[0],
                        idx[1],
                    )
                )
        elif packet.intent == "overlap":
            shared = _find(packet, "Shared consumers")
            pct = _find(packet, "Overlap % (shared / either)")
            sa, sb = [mt for mt in packet.metrics if mt.label.startswith("Share of ")][:2]
            facts.append(
                _st(
                    f"{shared.audience} share {shared.display()} consumers (overlap {pct.display()}).",
                    shared,
                    pct,
                )
            )
            facts.append(_st(f"{sa.label}: {sa.display()}. {sb.label}: {sb.display()}.", sa, sb))
            high = max((sa.value or 0), (sb.value or 0)) >= 0.4
            recs.append(
                _st(
                    "Deduplicate these audiences before buying media for both."
                    if high
                    else "The overlap is modest, so these audiences can be targeted separately.",
                    sa,
                    sb,
                )
            )
        return Answer(
            facts=facts, recommendations=recs, follow_ups=FOLLOW_UPS.get(packet.intent, [])
        )


# ------------------------------------------------------------------------------ Claude

SYSTEM_PROMPT = """You are the analytics assistant inside AudienceLens, a tool marketers use to understand synthetic consumer audiences.

You explain metrics that the platform has already calculated. You never calculate, estimate, or invent numbers.

Rules:
- Use only the metrics in the METRICS table. Every number you write must appear in that table (its value, its reference value, or a number inside its label). Index 100 means the same as all consumers; 130 or more is over-indexing; under 80 is under-indexing. You may say "52% more likely" for an index of 152.
- Put statements of what the data shows in "facts". Each fact cites the metric ids it uses in "metric_ids".
- Put advice in "recommendations". Recommendations are your judgment, not data; cite the metric ids that motivate each one. Do not add new numbers in recommendations.
- If the metrics cannot answer the question, say so in one fact with no numbers and cite no metrics.
- Write plain, short sentences for a marketing manager. 2 to 6 facts, 1 to 3 recommendations, 2 or 3 short follow-up questions they could ask next.
- All data is synthetic; never present it as real consumer research."""

ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "facts": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "metric_ids": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["text", "metric_ids"],
                "additionalProperties": False,
            },
        },
        "recommendations": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "metric_ids": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["text", "metric_ids"],
                "additionalProperties": False,
            },
        },
        "follow_ups": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["facts", "recommendations", "follow_ups"],
    "additionalProperties": False,
}


def metrics_table(packet: Packet) -> str:
    lines = ["id | audience | metric | value | all consumers"]
    for mt in packet.metrics:
        ref = "" if mt.reference is None else fmt(mt.reference, mt.unit)
        lines.append(f"{mt.id} | {mt.audience} | {mt.label} | {mt.display()} | {ref}")
    return "\n".join(lines)


class ClaudeProvider:
    name = "claude"

    def __init__(self, api_key: str, model: str, client: anthropic.Anthropic | None = None):
        self.model = model
        self.client = client or anthropic.Anthropic(api_key=api_key, timeout=45.0, max_retries=2)

    def answer(self, question: str, packet: Packet, history: list[dict]) -> Answer:
        messages = []
        for turn in history[-6:]:  # short memory: earlier questions and the answers' facts
            messages.append({"role": turn["role"], "content": turn["content"][:2000]})
        messages.append(
            {
                "role": "user",
                "content": f"QUESTION: {question}\n\nMETRICS (intent: {packet.intent}):\n"
                f"{metrics_table(packet)}",
            }
        )
        try:
            response = self.client.beta.messages.create(
                model=self.model,
                max_tokens=4000,
                system=[
                    {"type": "text", "text": SYSTEM_PROMPT, "cache_control": {"type": "ephemeral"}}
                ],
                messages=messages,
                output_config={
                    "effort": "low",
                    "format": {"type": "json_schema", "schema": ANSWER_SCHEMA},
                },
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except anthropic.AuthenticationError as e:
            raise ProviderError("The AI service rejected the API key") from e
        except anthropic.RateLimitError as e:
            raise ProviderError("The AI service is busy (rate limited)") from e
        except anthropic.APIStatusError as e:
            raise ProviderError(f"The AI service returned an error ({e.status_code})") from e
        except anthropic.APIConnectionError as e:
            raise ProviderError("Could not reach the AI service") from e

        if response.stop_reason == "refusal":
            raise ProviderError("The AI declined this question")
        if response.stop_reason == "max_tokens":
            raise ProviderError("The AI answer was cut off")
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return Answer.model_validate(json.loads(text))
        except (json.JSONDecodeError, ValidationError) as e:
            log.warning("Unparseable AI answer: %s", text[:200])
            raise ProviderError("The AI answer could not be read") from e
