"""Report exports: CSV (data), Excel (data plus definitions), PowerPoint (summary deck).

Every number comes from the analytics engine. The written insights come from the assistant's
built-in (mock) provider, so exports are free, deterministic, and never call a paid model.
"""

import csv
import io
from dataclasses import dataclass, field
from datetime import UTC, datetime

from app.ai import assistant
from app.ai.providers import MockProvider
from app.analytics import service
from app.analytics.glossary import GLOSSARY
from app.analytics.store import get_store
from app.synthetic.catalog import SECTION_LABELS

DISCLAIMER = (
    "AudienceLens portfolio demo. All consumers, brands, and segments are synthetic; "
    "no real people or companies are represented."
)
FORMATS = {
    "csv": ("text/csv; charset=utf-8", "csv"),
    "xlsx": ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"),
    "pptx": ("application/vnd.openxmlformats-officedocument.presentationml.presentation", "pptx"),
}


@dataclass
class ExportData:
    report_name: str
    audience_name: str
    segment: str
    size: int
    population: int
    generated_at: datetime
    behaviors: list[dict]
    demographics: list[dict]
    facts: list[str] = field(default_factory=list)
    recommendations: list[str] = field(default_factory=list)

    @property
    def share(self) -> float:
        return self.size / self.population if self.population else 0.0


def build(report_name: str, segs: tuple[str, ...], segment: str) -> ExportData:
    store = get_store()
    persona = service.persona_payload(report_name, segs, segment)
    mask = service._audience_mask(store, segs, segment)
    behaviors = sorted(
        service.behavior_rows(store, mask),
        key=lambda r: (list(SECTION_LABELS).index(r["section"]), -(r["index"] or 0)),
    )
    demographics = [
        {"dimension": block["label"], **row}
        for block in persona["demographics"].values()
        for row in block["rows"]
    ]
    ai = assistant.ask(
        "Summarize this audience", report_name, segs, segment, [], provider=MockProvider()
    )
    recs: list[str] = []
    for q in (
        "Summarize this audience",
        "Which channels should we prioritize?",
        "Where are the growth opportunities?",
    ):
        answer = assistant.ask(q, report_name, segs, segment, [], provider=MockProvider())
        for r in answer["answer"]["recommendations"]:
            if r["text"] not in recs:
                recs.append(r["text"])
    return ExportData(
        report_name=report_name,
        audience_name=persona["audience"]["name"],
        segment=segment,
        size=persona["audience"]["size"],
        population=int(store.population.sum()),
        generated_at=datetime.now(UTC),
        behaviors=behaviors,
        demographics=demographics,
        facts=[f["text"] for f in ai["answer"]["facts"]],
        recommendations=recs,
    )


def _pct(x):
    return None if x is None else round(x * 100, 1)


# ------------------------------------------------------------------------------ CSV


CSV_HEADER = [
    "type",
    "section",
    "label",
    "audience_count",
    "audience_pct",
    "all_consumers_pct",
    "index",
    "index_band",
]


def to_csv(d: ExportData) -> bytes:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(CSV_HEADER)
    for r in d.behaviors:
        w.writerow(
            [
                "behavior",
                SECTION_LABELS[r["section"]],
                r["label"],
                r["count"],
                _pct(r["rate"]),
                _pct(r["reference_rate"]),
                r["index"],
                r["band"],
            ]
        )
    for r in d.demographics:
        w.writerow(
            [
                "demographic",
                r["dimension"],
                r["category"],
                r["count"],
                _pct(r["share"]),
                _pct(r["reference_share"]),
                r["index"],
                r["band"],
            ]
        )
    return ("﻿" + buf.getvalue()).encode()  # BOM so Excel opens UTF-8 correctly


# ------------------------------------------------------------------------------ Excel


def to_xlsx(d: ExportData) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill

    wb = Workbook()
    bold = Font(bold=True)
    head_fill = PatternFill("solid", fgColor="E6F2F1")

    ws = wb.active
    ws.title = "Summary"
    ws["A1"] = d.report_name
    ws["A1"].font = Font(bold=True, size=14)
    rows = [
        ("Audience", d.audience_name),
        ("Consumers", d.size),
        ("Share of all consumers", d.share),
        ("Generated", d.generated_at.strftime("%Y-%m-%d %H:%M UTC")),
        ("Data", DISCLAIMER),
    ]
    for i, (k, v) in enumerate(rows, start=3):
        ws.cell(i, 1, k).font = bold
        ws.cell(i, 2, v)
    ws["B5"].number_format = "0.0%"
    ws["B4"].number_format = "#,##0"
    r = len(rows) + 4
    ws.cell(r, 1, "Calculated facts").font = Font(bold=True, size=12)
    for t in d.facts:
        r += 1
        ws.cell(r, 1, t)
    r += 2
    ws.cell(
        r, 1, "AI recommendations (suggestions to review, written from the facts above)"
    ).font = Font(bold=True, size=12)
    for t in d.recommendations:
        r += 1
        ws.cell(r, 1, t)
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 60

    def table(title, header, data, pct_cols, widths):
        sh = wb.create_sheet(title)
        sh.append(header)
        for c in sh[1]:
            c.font = bold
            c.fill = head_fill
        for row in data:
            sh.append(row)
        for col in pct_cols:
            for cell in sh[col][1:]:
                cell.number_format = "0.0%"
        for col, wdt in widths.items():
            sh.column_dimensions[col].width = wdt
        sh.freeze_panes = "A2"
        sh.auto_filter.ref = sh.dimensions
        return sh

    table(
        "Behaviors",
        [
            "Section",
            "Behavior",
            "Consumers",
            "% of audience",
            "% of all consumers",
            "Index",
            "Band",
        ],
        [
            [
                SECTION_LABELS[b["section"]],
                b["label"],
                b["count"],
                b["rate"],
                b["reference_rate"],
                b["index"],
                b["band"],
            ]
            for b in d.behaviors
        ],
        ["D", "E"],
        {"A": 26, "B": 52, "C": 12, "D": 14, "E": 18, "F": 9, "G": 10},
    )
    table(
        "Demographics",
        ["Dimension", "Group", "Consumers", "% of audience", "% of all consumers", "Index", "Band"],
        [
            [
                x["dimension"],
                x["category"],
                x["count"],
                x["share"],
                x["reference_share"],
                x["index"],
                x["band"],
            ]
            for x in d.demographics
        ],
        ["D", "E"],
        {"A": 24, "B": 26, "C": 12, "D": 14, "E": 18, "F": 9, "G": 10},
    )
    defs = table(
        "Definitions",
        ["Metric", "Formula", "Denominator", "Notes"],
        [[g["name"], g["formula"], g["denominator"], g["notes"]] for g in GLOSSARY],
        [],
        {"A": 28, "B": 50, "C": 28, "D": 60},
    )
    for row in defs.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical="top")

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ------------------------------------------------------------------------------ PowerPoint

TEAL = (0x0F, 0x76, 0x6E)
GREY = (0xB8, 0xC0, 0xC8)


def to_pptx(d: ExportData) -> bytes:
    from pptx import Presentation
    from pptx.chart.data import CategoryChartData
    from pptx.dml.color import RGBColor
    from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION
    from pptx.util import Inches, Pt

    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
    blank = prs.slide_layouts[6]

    def text(slide, s, left, top, width, height, size=14, bold=False, color=None):
        tf = slide.shapes.add_textbox(left, top, width, height).text_frame
        tf.word_wrap = True
        lines = s if isinstance(s, list) else [s]
        for i, line in enumerate(lines):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.text = line
            p.font.size = Pt(size)
            p.font.bold = bold
            if color:
                p.font.color.rgb = RGBColor(*color)
            p.space_after = Pt(6)
        return tf

    def slide(title, subtitle=None):
        s = prs.slides.add_slide(blank)
        text(s, title, Inches(0.6), Inches(0.4), Inches(12), Inches(0.8), 28, True)
        if subtitle:
            text(
                s,
                subtitle,
                Inches(0.6),
                Inches(1.1),
                Inches(12),
                Inches(0.5),
                14,
                color=(0x55, 0x60, 0x6B),
            )
        text(
            s,
            DISCLAIMER,
            Inches(0.6),
            Inches(6.9),
            Inches(12),
            Inches(0.4),
            9,
            color=(0x80, 0x88, 0x90),
        )
        return s

    def bar_chart(s, rows, title):
        cd = CategoryChartData()
        cd.categories = [r[0][:48] for r in rows]
        cd.add_series("Index (100 = all consumers)", [r[1] for r in rows])
        gf = s.shapes.add_chart(
            XL_CHART_TYPE.BAR_CLUSTERED, Inches(0.6), Inches(1.7), Inches(12), Inches(5), cd
        )
        ch = gf.chart
        ch.has_legend = False
        ch.has_title = True
        ch.chart_title.text_frame.text = title
        plot = ch.plots[0]
        plot.has_data_labels = True
        plot.data_labels.number_format = "0"
        plot.data_labels.number_format_is_linked = False
        plot.series[0].format.fill.solid()
        plot.series[0].format.fill.fore_color.rgb = RGBColor(*TEAL)
        ch.category_axis.reverse_order = True
        ch.value_axis.minimum_scale = 0  # bars start at zero so lengths compare honestly
        ch.category_axis.tick_labels.font.size = Pt(11)
        ch.value_axis.tick_labels.font.size = Pt(10)

    # 1. Title
    s = prs.slides.add_slide(blank)
    text(s, d.report_name, Inches(0.8), Inches(2.4), Inches(11.5), Inches(1.2), 36, True, TEAL)
    text(
        s,
        [
            f"Audience: {d.audience_name}",
            f"{d.size:,} consumers ({d.share:.0%} of all consumers)",
            f"Exported {d.generated_at:%B %d, %Y}",
        ],
        Inches(0.8),
        Inches(3.7),
        Inches(11.5),
        Inches(1.6),
        18,
    )
    text(
        s,
        DISCLAIMER,
        Inches(0.8),
        Inches(6.6),
        Inches(11.5),
        Inches(0.5),
        10,
        color=(0x80, 0x88, 0x90),
    )

    # 2. Summary (calculated facts)
    s = slide("Audience summary", "Calculated facts: every number comes from the analytics engine")
    text(s, d.facts, Inches(0.6), Inches(1.8), Inches(12), Inches(4.8), 16)

    # 3. Top characteristics
    eligible = [
        b
        for b in d.behaviors
        if b["index"] is not None
        and b["count"] >= service.MIN_SUPPORT
        and (b["rate"] or 0) >= service.MIN_RATE
    ]
    top = sorted(eligible, key=lambda b: -b["index"])[:8]
    s = slide("Top characteristics", "Behaviors where this audience over-indexes most")
    bar_chart(s, [(b["label"], b["index"]) for b in top], "Index vs. all consumers")

    # 4. Channels
    channels = sorted(
        (b for b in eligible if b["section"] == "marketing_channels"), key=lambda b: -b["index"]
    )[:8]
    if channels:
        s = slide("Marketing channels", "Which channels this audience responds to, by index")
        bar_chart(s, [(b["label"], b["index"]) for b in channels], "Index vs. all consumers")

    # 5. Generation mix: audience vs. all consumers
    gen = [x for x in d.demographics if x["dimension"] == "Generation"]
    if gen:
        s = slide("Generation mix", "Share of the audience compared with all consumers")
        cd = CategoryChartData()
        cd.categories = [g["category"] for g in gen]
        cd.add_series(d.audience_name, [g["share"] or 0 for g in gen])
        cd.add_series("All consumers", [g["reference_share"] or 0 for g in gen])
        ch = s.shapes.add_chart(
            XL_CHART_TYPE.COLUMN_CLUSTERED, Inches(0.6), Inches(1.7), Inches(12), Inches(5), cd
        ).chart
        ch.has_legend = True
        ch.legend.position = XL_LEGEND_POSITION.BOTTOM
        ch.legend.include_in_layout = False
        ch.value_axis.tick_labels.number_format = "0%"
        ch.value_axis.tick_labels.number_format_is_linked = False
        for series, color in zip(ch.plots[0].series, (TEAL, GREY), strict=True):
            series.format.fill.solid()
            series.format.fill.fore_color.rgb = RGBColor(*color)

    # 6. Recommendations (clearly labeled)
    s = slide(
        "AI recommendations",
        "Suggestions written from the calculated facts. Review before acting: not findings.",
    )
    text(
        s,
        d.recommendations or ["No recommendations for this audience."],
        Inches(0.6),
        Inches(1.8),
        Inches(12),
        Inches(4.8),
        16,
    )

    # 7. Method
    s = slide("How to read these numbers")
    text(
        s,
        [
            f"{g['name']}: {g['formula']}"
            for g in GLOSSARY
            if g["key"]
            in ("audience_size", "penetration", "behavior_rate", "index", "bdi", "overlap_pct")
        ]
        + [
            "Index 130 or more = over-indexing; under 80 = under-indexing. "
            f"Rows with fewer than {service.MIN_SUPPORT} consumers are not ranked."
        ],
        Inches(0.6),
        Inches(1.6),
        Inches(12),
        Inches(5),
        14,
    )

    buf = io.BytesIO()
    prs.save(buf)
    return buf.getvalue()


RENDERERS = {"csv": to_csv, "xlsx": to_xlsx, "pptx": to_pptx}


def filename(report_slug: str, segment: str, fmt: str) -> str:
    return f"audiencelens-{report_slug}-{segment.replace('_', '-')}.{FORMATS[fmt][1]}"
