"""Turns a question into the metrics needed to answer it.

The model never calculates. This module routes a question to an intent, resolves which
audiences it is about, and asks the analytics engine for a small, labeled set of metrics
(the "metric packet"). Answers may only cite numbers from that packet.
"""

from dataclasses import dataclass, field

from app.analytics import compare as cmp
from app.analytics import metrics as m
from app.analytics import service as svc
from app.analytics.store import AnalyticsStore, get_store

INTENTS = ("summary", "channels", "compare", "brands", "demographics", "overlap", "opportunities")

# Order matters: the first intent whose keywords match wins.
KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("overlap", ("overlap", "shared", "in both", "duplicate", "same people")),
    ("compare", ("compare", "differ", "difference", " vs", "versus", "contrast")),
    (
        "channels",
        ("channel", "media", "marketing", "advertis", " ads", "reach them", "where should"),
    ),
    ("brands", ("brand", "bdi", "buy ", "buying", "purchase")),
    ("demographics", ("who are", "who is", "age", "income", "demographic", "generation", "live")),
    ("opportunities", ("opportunit", "growth", "target", "best customers", "valuable", "focus")),
    ("summary", ("summar", "overview", "tell me about", "describe", "profile", "key insight")),
]


@dataclass
class Metric:
    id: str
    label: str
    value: float | int | None
    unit: str  # percent | index | count | score
    audience: str
    reference: float | None = None  # same metric among all consumers, when meaningful

    def display(self) -> str:
        return fmt(self.value, self.unit)

    def as_dict(self) -> dict:
        return {
            "id": self.id,
            "label": self.label,
            "value": self.value,
            "unit": self.unit,
            "audience": self.audience,
            "display": self.display(),
            "reference": self.reference,
            "reference_display": None if self.reference is None else fmt(self.reference, self.unit),
        }


def fmt(value, unit: str) -> str:
    if value is None:
        return "n/a"
    if unit == "percent":
        return f"{value * 100:.0f}%"
    if unit == "index":
        return f"{value:.0f}"
    if unit == "count":
        return f"{int(value):,}"
    return f"{value:.1f}"


@dataclass
class Packet:
    intent: str
    audiences: list[str]
    metrics: list[Metric] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)

    def add(self, label, value, unit, audience, reference=None) -> Metric:
        metric = Metric(f"m{len(self.metrics) + 1}", label, value, unit, audience, reference)
        self.metrics.append(metric)
        return metric


def classify(question: str) -> str | None:
    q = f" {question.lower()} "
    for intent, words in KEYWORDS:
        if any(w in q for w in words):
            return intent
    return None


def mentioned_segments(store: AnalyticsStore, question: str) -> list[str]:
    """Segments named in the question, in the order they appear."""
    q = question.lower().replace("-", " ")
    hits = []
    for key, meta in store.segment_meta.items():
        name = meta["name"].lower().replace("-", " ")
        stem = name.replace(" consumers", "").replace(" shoppers", "").replace(" seekers", "")
        candidates = {name, stem, key.replace("_", " ")}
        positions = [q.find(c) for c in candidates if c and q.find(c) >= 0]
        if positions:
            hits.append((min(positions), key))
    return [k for _, k in sorted(hits)]


def _name(store: AnalyticsStore, report_name: str, key: str) -> str:
    return f"{report_name} (total audience)" if key == "total" else store.segment_meta[key]["name"]


def _mask(store: AnalyticsStore, segs: tuple[str, ...], key: str):
    return store.union_mask(list(segs)) if key == "total" else store.segment_masks[key]


def build_packet(
    question: str, report_name: str, report_segments: tuple[str, ...], segment: str
) -> Packet | None:
    """Return the metrics for a question, or None when it is outside what AI can answer."""
    store = get_store()
    intent = classify(question)
    if intent is None:
        return None
    named = mentioned_segments(store, question)
    primary = named[0] if named else segment
    if primary != "total" and primary not in store.segment_masks:
        primary = "total"
    packet = Packet(intent=intent, audiences=[primary])
    builder = {
        "summary": _summary,
        "channels": _channels,
        "compare": _compare,
        "brands": _brands,
        "demographics": _demographics,
        "overlap": _overlap,
        "opportunities": _opportunities,
    }[intent]
    builder(packet, store, report_name, report_segments, primary, named)
    return packet


def _rows(store, segs, key):
    return svc.behavior_rows(store, _mask(store, segs, key))


def _add_rows(packet, rows, audience, limit):
    seen = {(mt.label, mt.audience) for mt in packet.metrics}
    for r in rows[:limit]:
        if (f"{r['label']}: index", audience) in seen:
            continue  # already in the packet (e.g. a channel that is also a top behavior)
        packet.add(
            f"{r['label']}: share of audience", r["rate"], "percent", audience, r["reference_rate"]
        )
        packet.add(f"{r['label']}: index", r["index"], "index", audience, 100)


def _basics(packet, store, report_name, segs, key):
    mask = _mask(store, segs, key)
    name = _name(store, report_name, key)
    packet.add("Audience size", int(mask.sum()), "count", name)
    packet.add(
        "Share of all consumers",
        svc._r(m.audience_penetration(mask, store.population)),
        "percent",
        name,
    )
    packet.add(
        "Purchase propensity index",
        svc._r(m.relative_propensity(mask, store.population, store.propensity), 1),
        "index",
        name,
        100,
    )
    return mask, name


def _summary(packet, store, report_name, segs, key, named):
    mask, name = _basics(packet, store, report_name, segs, key)
    rows = _rows(store, segs, key)
    _add_rows(packet, svc._top(rows, 4), name, 4)
    chans = svc._top(rows, 2, section="marketing_channels")
    _add_rows(packet, chans, name, 2)
    for c in svc._top_characteristics(store, mask, 2):
        packet.add(f"{c['label']}: index", c["index"], "index", name, 100)


def _channels(packet, store, report_name, segs, key, named):
    name = _name(store, report_name, key)
    rows = [r for r in _rows(store, segs, key) if r["section"] == "marketing_channels"]
    rows.sort(key=lambda r: (r["index"] is None, -(r["index"] or 0)))
    _add_rows(packet, rows, name, len(rows))


def _brands(packet, store, report_name, segs, key, named):
    name = _name(store, report_name, key)
    rows = [r for r in _rows(store, segs, key) if r["brand_id"] is not None and r["index"]]
    rows.sort(key=lambda r: -r["index"])
    for r in rows[:5] + rows[-2:]:
        brand = store.brands[r["brand_id"]]["name"]
        packet.add(f"{brand}: Brand Development Index (BDI)", r["index"], "index", name, 100)
        packet.add(
            f"{brand}: bought in the last 12 months",
            r["rate"],
            "percent",
            name,
            r["reference_rate"],
        )


def _demographics(packet, store, report_name, segs, key, named):
    mask, name = _basics(packet, store, report_name, segs, key)
    for c in svc._top_characteristics(store, mask, 5):
        packet.add(
            f"{c['label']}: share of audience", c["share"], "percent", name, c["reference_share"]
        )
        packet.add(f"{c['label']}: index", c["index"], "index", name, 100)


def _opportunities(packet, store, report_name, segs, key, named):
    _, name = _basics(packet, store, report_name, segs, key)
    rows = _rows(store, segs, key)
    top = svc._top(rows, 5, predicate=lambda r: svc._eligible(r) and r["section"] != "purchase")
    _add_rows(packet, top, name, 5)
    _add_rows(packet, svc._top(rows, 3, section="marketing_channels"), name, 3)


def _pair(store, segs, key, named) -> tuple[str, str]:
    """Two audiences to compare: the two named, or the selected one against the total."""
    if len(named) >= 2:
        return named[0], named[1]
    if key == "total":
        a = named[0] if named else max(segs, key=lambda s: int(store.segment_masks[s].sum()))
        return a, "total"
    return key, "total"


def _compare(packet, store, report_name, segs, key, named):
    a, b = _pair(store, segs, key, named)
    packet.audiences = [a, b]
    spec = []
    for k in (a, b):
        segments = segs if k == "total" else (k,)
        meta = store.segment_meta.get(k, {"color": "neutral"})
        spec.append(cmp.ColumnSpec(k, _name(store, report_name, k), meta["color"], segments))
    data = cmp.compare(spec)
    for col in data["columns"]:
        packet.add("Audience size", col["size"], "count", col["name"])
    ranked = sorted(
        (r for r in data["rows"] if r["divergence"] is not None and cmp._meaningful(r)),
        key=lambda r: -r["divergence"],
    )[:6]
    for r in ranked:
        for i, col in enumerate(data["columns"]):
            packet.add(f"{r['label']}: index", r["cells"][i]["index"], "index", col["name"], 100)


def _overlap(packet, store, report_name, segs, key, named):
    if len(named) >= 2:
        a, b = named[0], named[1]
    else:
        a = named[0] if named else (key if key != "total" else segs[0])
        others = [s for s in store.segment_meta if s != a]
        b = max(others, key=lambda s: int((store.segment_masks[a] & store.segment_masks[s]).sum()))
    packet.audiences = [a, b]
    o = m.overlap(store.segment_masks[a], store.segment_masks[b])
    an, bn = store.segment_meta[a]["name"], store.segment_meta[b]["name"]
    both = f"{an} and {bn}"
    packet.add("Audience size", o.size_a, "count", an)
    packet.add("Audience size", o.size_b, "count", bn)
    packet.add("Shared consumers", o.shared, "count", both)
    packet.add("Overlap % (shared / either)", svc._r(o.overlap_pct), "percent", both)
    packet.add(f"Share of {an} also in {bn}", svc._r(o.share_of_a), "percent", both)
    packet.add(f"Share of {bn} also in {an}", svc._r(o.share_of_b), "percent", both)
