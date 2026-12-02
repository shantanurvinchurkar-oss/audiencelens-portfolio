"""Default widget layouts. Seeded into `widget_configs` for each report; editors will be
able to change them (Phase 5). Each widget reads one data source from the tab payload."""

WIDGET_TYPES = {
    "kpi": "Single headline number with optional index",
    "bar": "Vertical or horizontal bars for one measure across categories",
    "donut": "Parts of a whole (shares of the audience)",
    "horizontal_comparison": "Audience vs. reference population, with index per row",
    "table": "Sortable data table",
    "heatmap": "Grid of index values (rows x columns)",
    "geo": "US state tile map of index or share",
    "narrative": "Text summary built from calculated metrics",
    "ranked_list": "Ordered list with index badges",
    "segment_cards": "Interactive cards, one per segment",
    "signal_tiles": "Seven key audience signals",
}


def _w(key, wtype, title, source, description="", section="", **config):
    return {
        "widget_key": key,
        "widget_type": wtype,
        "title": title,
        "data_source": source,
        "description": description,
        "section": section,
        "config": config,
    }


OVERVIEW = [
    _w(
        "kpi-size",
        "kpi",
        "Total audience",
        "kpis.audience_size",
        "Distinct consumers in at least one of the report's segments.",
    ),
    _w("kpi-segments", "kpi", "Segments", "kpis.segment_count"),
    _w(
        "kpi-propensity",
        "kpi",
        "Avg. purchase propensity",
        "kpis.avg_propensity",
        "Mean modeled 90-day purchase propensity (0-100).",
    ),
    _w(
        "kpi-penetration",
        "kpi",
        "Audience penetration",
        "kpis.penetration",
        "Audience size divided by all consumers.",
    ),
    _w(
        "summary",
        "narrative",
        "Audience summary",
        "summary",
        "Built only from the calculated metrics on this page.",
    ),
    _w(
        "segment-cards",
        "segment_cards",
        "Segments",
        "segment_cards",
        "Sorted by average purchase propensity. Select a card to open its persona.",
    ),
    _w(
        "top-behaviors",
        "ranked_list",
        "Highest-indexing behaviors",
        "top_behaviors",
        "Behaviors most over-represented in the audience versus all consumers "
        "(min. 5% of audience and 30 consumers).",
        metric="index",
        limit=8,
    ),
    _w(
        "top-characteristics",
        "horizontal_comparison",
        "Top audience characteristics",
        "top_characteristics",
        "Demographic groups that over-index most in the audience.",
        measure="share",
        limit=6,
    ),
    _w(
        "channels",
        "bar",
        "Leading marketing channels",
        "channels",
        "Share of the audience preferring each channel, with index.",
        measure="rate",
        limit=10,
        orientation="horizontal",
    ),
    _w(
        "channel-heatmap",
        "heatmap",
        "Channel preference by segment",
        "segment_channel_heatmap",
        "Index of each channel preference within each segment.",
    ),
    _w("generation", "donut", "Generation mix", "demographics.generation"),
    _w("income", "bar", "Household income", "demographics.income_band", measure="share"),
    _w(
        "under-behaviors",
        "ranked_list",
        "Least likely behaviors",
        "under_behaviors",
        "Behaviors most under-represented versus all consumers.",
        metric="index",
        limit=5,
    ),
]

PERSONA = [
    _w("hero", "signal_tiles", "Key signals", "hero", section="hero"),
    _w(
        "moments",
        "horizontal_comparison",
        "Occasions, routines, and motivations",
        "sections.consumer_moments.rows",
        "When and why this audience shops.",
        section="consumer_moments",
        measure="rate",
        limit=11,
        group_by="category",
    ),
    _w("demo-generation", "donut", "Generation", "demographics.generation", section="demographics"),
    _w("demo-age", "bar", "Age", "demographics.age_band", section="demographics", measure="share"),
    _w(
        "demo-income",
        "bar",
        "Household income",
        "demographics.income_band",
        section="demographics",
        measure="share",
    ),
    _w(
        "demo-geo",
        "geo",
        "Where they live",
        "geo",
        "Index by state versus all consumers (states with fewer than 50 consumers in the "
        "audience are greyed out).",
        section="demographics",
        measure="index",
    ),
    _w(
        "demo-region",
        "bar",
        "Region",
        "demographics.region",
        section="demographics",
        measure="share",
    ),
    _w("demo-gender", "donut", "Gender", "demographics.gender", section="demographics"),
    _w(
        "demo-hh-size",
        "bar",
        "Household size",
        "demographics.household_size_band",
        section="demographics",
        measure="share",
    ),
    _w(
        "demo-area",
        "bar",
        "Area type",
        "demographics.urbanicity",
        section="demographics",
        measure="share",
    ),
    _w(
        "demo-children",
        "donut",
        "Children at home",
        "demographics.children",
        section="demographics",
    ),
    _w(
        "media",
        "horizontal_comparison",
        "Media and online behavior",
        "sections.media.rows",
        "Weekly or daily media habits.",
        section="media",
        measure="rate",
        limit=12,
    ),
    _w(
        "marketing-channels",
        "bar",
        "Marketing channel preferences",
        "sections.marketing_channels.rows",
        "How this audience prefers to hear from brands.",
        section="media",
        measure="rate",
        orientation="horizontal",
        limit=10,
    ),
    _w(
        "shopping",
        "horizontal_comparison",
        "Shopping behaviors",
        "sections.channels_shopping.rows",
        section="channels_shopping",
        measure="rate",
        limit=13,
    ),
    _w(
        "online-split",
        "donut",
        "Online vs. in-store",
        "demographics.online_split",
        "Mostly in-store: under 30% of spend online. Mostly online: over 60%.",
        section="channels_shopping",
    ),
    _w(
        "frequency",
        "bar",
        "Shopping frequency",
        "demographics.purchase_frequency",
        section="channels_shopping",
        measure="share",
    ),
    _w(
        "brands",
        "table",
        "Brand purchase likelihood",
        "sections.purchase.brands",
        "Fictional brands ranked by Brand Development Index (BDI) versus all consumers.",
        section="purchase",
        sort="bdi",
    ),
    _w(
        "products",
        "ranked_list",
        "Product categories",
        "sections.purchase.products",
        section="purchase",
        metric="index",
    ),
    _w(
        "passions",
        "horizontal_comparison",
        "Hobbies and interests",
        "sections.passions.rows",
        section="passions",
        measure="rate",
        limit=16,
    ),
    _w(
        "lifestyle",
        "ranked_list",
        "Lifestyle",
        "sections.lifestyle.rows",
        section="passions",
        metric="index",
    ),
    _w(
        "wellness",
        "horizontal_comparison",
        "Health and wellness preferences",
        "sections.health_wellness.rows",
        section="health_wellness",
        measure="rate",
        limit=10,
    ),
]

_OVERVIEW_LAYOUT = {
    "kpi-size": "quarter",
    "kpi-segments": "quarter",
    "kpi-propensity": "quarter",
    "kpi-penetration": "quarter",
    "summary": "half",
    "top-characteristics": "half",
    "segment-cards": "full",
    "top-behaviors": "half",
    "channels": "half",
    "channel-heatmap": "full",
    "generation": "third",
    "income": "third",
    "under-behaviors": "third",
}
_ov = {w["widget_key"]: w for w in OVERVIEW}
OVERVIEW = [
    {**_ov[k], "config": {**_ov[k]["config"], "span": span}} for k, span in _OVERVIEW_LAYOUT.items()
]
assert len(OVERVIEW) == len(_ov)

# Grid width per persona widget (full, half, third, two_thirds, quarter) and display order.
_PERSONA_LAYOUT = {
    "hero": "full",
    "moments": "full",
    "demo-generation": "third",
    "demo-age": "third",
    "demo-gender": "third",
    "demo-income": "half",
    "demo-region": "half",
    "demo-geo": "two_thirds",
    "demo-children": "third",
    "demo-hh-size": "half",
    "demo-area": "half",
    "media": "half",
    "marketing-channels": "half",
    "shopping": "full",
    "online-split": "half",
    "frequency": "half",
    "brands": "full",
    "products": "full",
    "passions": "half",
    "lifestyle": "half",
    "wellness": "full",
}
_by_key = {w["widget_key"]: w for w in PERSONA}
PERSONA = [
    {**_by_key[k], "config": {**_by_key[k]["config"], "span": span}}
    for k, span in _PERSONA_LAYOUT.items()
]
assert len(PERSONA) == len(_by_key)

DEFAULT_LAYOUTS = {"overview": OVERVIEW, "persona": PERSONA}
