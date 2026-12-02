"""Grounding check: every number in an answer must come from the metric packet.

Numbers are pulled out of each statement and matched against the packet's values (as
displayed, allowing for rounding) and against numbers that appear inside metric labels
(for example "18-24" or "last 12 months"). Statements with any unmatched number are
removed before the answer reaches the user.
"""

import re

from app.ai.context import Packet

# Numbers that need no source: small counts ("two segments", "top 3") and the index scale.
ALWAYS_ALLOWED = {float(n) for n in range(0, 11)} | {80.0, 100.0, 130.0}

NUMBER = re.compile(
    r"(?<![A-Za-z])\$?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([KkMm](?![a-z]))?\s*(%)?"
)


def numbers_in(text: str) -> list[tuple[float, bool, bool]]:
    """(value, is_percent, is_compact) for each number in the text."""
    out = []
    for raw, suffix, pct in NUMBER.findall(text):
        value = float(raw.replace(",", ""))
        if suffix:
            value *= 1_000 if suffix.lower() == "k" else 1_000_000
        out.append((value, bool(pct), bool(suffix)))
    return out


def allowed_values(packet: Packet) -> list[float]:
    vals: list[float] = list(ALWAYS_ALLOWED)
    for mt in packet.metrics:
        for v in (mt.value, mt.reference):
            if v is None:
                continue
            vals.append(float(v))
            if mt.unit == "percent":
                vals.append(float(v) * 100)
        for n, _, _ in numbers_in(mt.label):
            vals.append(n)
        # Differences people naturally state: "52% more likely" from index 152.
        if mt.unit == "index" and mt.value is not None:
            vals.append(abs(float(mt.value) - 100))
    for audience in {mt.audience for mt in packet.metrics}:
        vals.extend(n for n, _, _ in numbers_in(audience))
    return vals


def _matches(value: float, compact: bool, allowed: list[float]) -> bool:
    for a in allowed:
        if compact:
            if a and abs(value - a) / abs(a) <= 0.06:  # "4.5K" for 4,512
                return True
        elif abs(value - a) <= 0.51 or (a and abs(value - a) / abs(a) <= 0.005):
            return True
    return False


def unsupported_numbers(text: str, packet: Packet) -> list[str]:
    allowed = allowed_values(packet)
    bad = []
    for value, _, compact in numbers_in(text):
        if not _matches(value, compact, allowed):
            bad.append(f"{value:g}")
    return bad


def check(statements: list[dict], packet: Packet) -> tuple[list[dict], list[dict]]:
    """Split statements into (kept, removed). Each removed item lists the unmatched numbers.

    A statement must also cite only metric ids that exist in the packet.
    """
    ids = {mt.id for mt in packet.metrics}
    kept, removed = [], []
    for st in statements:
        bad = unsupported_numbers(st.get("text", ""), packet)
        cited = [i for i in st.get("metric_ids", []) if i in ids]
        unknown_ids = [i for i in st.get("metric_ids", []) if i not in ids]
        if bad or unknown_ids:
            removed.append({**st, "unsupported_numbers": bad, "unknown_metric_ids": unknown_ids})
        else:
            kept.append({**st, "metric_ids": cited})
    return kept, removed
