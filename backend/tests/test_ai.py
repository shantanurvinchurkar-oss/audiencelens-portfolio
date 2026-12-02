"""Phase 4: grounded AI assistant (routing, grounding, providers, endpoint)."""

import json
from types import SimpleNamespace

import anthropic
import httpx
import pytest

from app.ai import assistant, grounding
from app.ai.context import Packet, build_packet, classify, mentioned_segments
from app.ai.providers import ClaudeProvider, MockProvider

REPORT = "total-market-landscape"
QUESTIONS = {
    "Which channels should we prioritize?": "channels",
    "Summarize this audience": "summary",
    "Compare Digital-First Consumers and Value-Conscious Shoppers": "compare",
    "How much do they overlap with Brand Loyalists?": "overlap",
    "Which brands over-index?": "brands",
    "Who are they?": "demographics",
    "Where are the growth opportunities?": "opportunities",
}


@pytest.fixture(scope="module")
def segs(test_engine):
    from app.analytics.store import get_store

    return tuple(get_store().segment_meta)


@pytest.mark.parametrize("question,intent", QUESTIONS.items())
def test_classify(question, intent):
    assert classify(question) == intent


def test_unsupported_questions_are_not_routed():
    assert classify("What's the weather in Paris?") is None


def test_mentioned_segments_in_order(segs):
    from app.analytics.store import get_store

    found = mentioned_segments(get_store(), "compare value-conscious shoppers with digital first")
    assert found == ["value_conscious", "digital_first"]


def test_numbers_in():
    nums = grounding.numbers_in("Index 152, 58% of 5,500 consumers (4.5K) and $125K")
    assert (152.0, False, False) in nums
    assert (58.0, True, False) in nums
    assert (5500.0, False, False) in nums
    assert (4500.0, False, True) in nums


def _packet():
    p = Packet(intent="channels", audiences=["x"])
    p.add("Streams music daily: share of audience", 0.581, "percent", "Seg", 0.29)
    p.add("Streams music daily: index", 199.4, "index", "Seg", 100)
    p.add("Age: 18-24: index", 266.0, "index", "Seg", 100)
    p.add("Audience size", 5512, "count", "Seg")
    return p


def test_grounding_keeps_supported_numbers():
    ok = [
        {"text": "58% stream music daily (index 199), vs. 29% of everyone.", "metric_ids": ["m1"]},
        {"text": "They are 99% more likely than average to stream.", "metric_ids": ["m2"]},
        {
            "text": "Ages 18-24 over-index at 266; the audience has 5,512 people (5.5K).",
            "metric_ids": [],
        },
        {"text": "Anything 130 or above is over-indexing; 100 is average.", "metric_ids": []},
    ]
    kept, removed = grounding.check(ok, _packet())
    assert removed == [] and len(kept) == 4


def test_grounding_removes_invented_numbers_and_ids():
    bad = [
        {"text": "73% stream music daily.", "metric_ids": ["m1"]},
        {"text": "Index 199 for music.", "metric_ids": ["m99"]},
    ]
    kept, removed = grounding.check(bad, _packet())
    assert kept == []
    assert removed[0]["unsupported_numbers"] == ["73"]
    assert removed[1]["unknown_metric_ids"] == ["m99"]


@pytest.mark.parametrize("question", list(QUESTIONS))
@pytest.mark.parametrize("segment", ["total", "digital_first", "brand_loyalists"])
def test_mock_answers_are_fully_grounded(segs, question, segment):
    result = assistant.ask(question, "Total Market", segs, segment, [], provider=MockProvider())
    assert result["status"] == "ok" and result["mode"] == "mock"
    assert result["grounding"]["removed"] == [], result["grounding"]["removed"]
    assert result["answer"]["facts"], "every supported intent produces facts"
    ids = {mt["id"] for mt in result["metrics"]}
    for st in result["answer"]["facts"] + result["answer"]["recommendations"]:
        assert set(st["metric_ids"]) <= ids


def test_packet_values_come_from_the_engine(segs):
    from app.analytics import metrics as m
    from app.analytics.store import get_store

    s = get_store()
    p = build_packet("Which channels work?", "R", segs, "digital_first")
    mask = s.segment_masks["digital_first"]
    for mt in p.metrics:
        if mt.unit == "percent":
            key = next(a.key for a in s.attributes if mt.label.startswith(a.label + ":"))
            assert mt.value == pytest.approx(m.behavior_rate(mask, s.column(key)), abs=1e-4)


# ------------------------------------------------------------------------------ Claude provider


class FakeClient:
    def __init__(self, reply=None, error=None, stop_reason="end_turn"):
        self.calls = []
        self.reply, self.error, self.stop_reason = reply, error, stop_reason
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        text = json.dumps(self.reply) if isinstance(self.reply, dict) else self.reply
        return SimpleNamespace(
            stop_reason=self.stop_reason, content=[SimpleNamespace(type="text", text=text)]
        )


def _claude(client):
    return ClaudeProvider("test-key", "claude-opus-5-5", client=client)


def test_claude_answer_is_grounded_and_request_is_shaped(segs):
    packet = build_packet("Which channels should we prioritize?", "R", segs, "digital_first")
    m1, m2 = packet.metrics[0], packet.metrics[1]
    reply = {
        "facts": [
            {
                "text": f"{m1.label.split(':')[0]} reaches {m1.display()} of them "
                f"(index {m2.display()}).",
                "metric_ids": [m1.id, m2.id],
            },
            {"text": "It reaches 91% of them.", "metric_ids": [m1.id]},
        ],
        "recommendations": [{"text": "Lead with influencer partnerships.", "metric_ids": [m2.id]}],
        "follow_ups": ["Which brands over-index?"],
    }
    client = FakeClient(reply)
    result = assistant.ask(
        "Which channels should we prioritize?",
        "R",
        segs,
        "digital_first",
        [],
        provider=_claude(client),
    )
    assert result["mode"] == "claude"
    assert len(result["answer"]["facts"]) == 1  # the invented 91% was removed
    assert result["grounding"]["removed"][0]["unsupported_numbers"] == ["91"]
    call = client.calls[0]
    assert call["model"] == "claude-opus-5-5"
    assert call["output_config"]["format"]["type"] == "json_schema"
    assert call["fallbacks"] == "default"
    assert "METRICS" in call["messages"][-1]["content"]
    assert m1.id in call["messages"][-1]["content"]


def test_claude_unverifiable_answer_falls_back_to_mock(segs):
    reply = {
        "facts": [{"text": "93% of them love podcasts.", "metric_ids": []}],
        "recommendations": [],
        "follow_ups": [],
    }
    result = assistant.ask(
        "Summarize this audience", "R", segs, "total", [], provider=_claude(FakeClient(reply))
    )
    assert result["mode"] == "mock" and result["answer"]["facts"]
    assert "could not be verified" in result["message"]


@pytest.mark.parametrize(
    "client",
    [
        FakeClient(error=anthropic.APIConnectionError(request=httpx.Request("POST", "https://x"))),
        FakeClient(reply="not json"),
        FakeClient(
            reply={"facts": [], "recommendations": [], "follow_ups": []}, stop_reason="refusal"
        ),
    ],
)
def test_claude_failures_fall_back_to_mock(segs, client):
    result = assistant.ask(
        "Which brands over-index?", "R", segs, "total", [], provider=_claude(client)
    )
    assert result["mode"] == "mock"
    assert result["message"] and "built-in answer" in result["message"]
    assert result["answer"]["facts"]


# ------------------------------------------------------------------------------ endpoint


def test_ask_endpoint(anon_client, auth_headers):
    assistant.limiter.reset()
    r = anon_client.post(
        "/api/v1/ai/ask",
        headers=auth_headers["brand_viewer"],
        json={
            "report": REPORT,
            "segment": "digital_first",
            "question": "Which channels should we prioritize?",
        },
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["mode"] == "mock" and body["intent"] == "channels"
    assert any(mt["cited"] for mt in body["metrics"])


def test_ask_unsupported_and_validation(client):
    assistant.limiter.reset()
    r = client.post("/api/v1/ai/ask", json={"report": REPORT, "question": "Tell me a joke"})
    assert r.status_code == 200 and r.json()["status"] == "unsupported"
    assert (
        client.post("/api/v1/ai/ask", json={"report": REPORT, "question": "x"}).status_code == 422
    )
    r = client.post(
        "/api/v1/ai/ask",
        json={
            "report": "peakform-growth-audiences",
            "segment": "value_conscious",
            "question": "Summarize",
        },
    )
    assert r.status_code == 404


def test_ask_requires_sign_in(anon_client):
    assert (
        anon_client.post(
            "/api/v1/ai/ask", json={"report": REPORT, "question": "Summarize"}
        ).status_code
        == 401
    )


def test_ask_rate_limited(client):
    from app.core.config import get_settings

    assistant.limiter.reset()
    limit = get_settings().ai_requests_per_minute
    for _ in range(limit):
        assert (
            client.post(
                "/api/v1/ai/ask", json={"report": REPORT, "question": "Summarize"}
            ).status_code
            == 200
        )
    r = client.post("/api/v1/ai/ask", json={"report": REPORT, "question": "Summarize"})
    assert r.status_code == 429
    assistant.limiter.reset()


def test_ask_is_audited(client, test_engine):
    from sqlalchemy import text

    assistant.limiter.reset()
    with test_engine.connect() as c:
        before = c.execute(text("SELECT count(*) FROM audit_log WHERE action='ai.ask'")).scalar()
    client.post("/api/v1/ai/ask", json={"report": REPORT, "question": "Summarize"})
    with test_engine.connect() as c:
        after = c.execute(text("SELECT count(*) FROM audit_log WHERE action='ai.ask'")).scalar()
    assert after == before + 1


def test_status_and_suggestions(client):
    assert client.get("/api/v1/ai/status").json()["mode"] == "mock"
    s = client.get("/api/v1/ai/suggestions", params={"segment": "digital_first"}).json()[
        "suggestions"
    ]
    assert any("Digital-First Consumers" in x for x in s)
