"""Metric glossary: one source for definitions shown in the app, search, exports, and AI."""

GLOSSARY: list[dict] = [
    {
        "key": "audience_size",
        "name": "Audience size",
        "formula": "Number of distinct consumers in the audience",
        "denominator": "None (a count)",
        "notes": "A report's total audience is the union of its segments, never the sum.",
    },
    {
        "key": "penetration",
        "name": "Audience penetration",
        "formula": "Audience size / all consumers",
        "denominator": "All consumers",
        "notes": "n/a when there are no consumers.",
    },
    {
        "key": "behavior_rate",
        "name": "Behavior rate",
        "formula": "Consumers in the audience with the behavior / audience size",
        "denominator": "Audience size",
        "notes": "Shown as a percentage of the audience.",
    },
    {
        "key": "index",
        "name": "Index",
        "formula": "(Audience rate / rate among all consumers) x 100",
        "denominator": "Rate among all consumers",
        "notes": "100 = same as everyone. 130 or more is over-indexing; under 80 is "
        "under-indexing. n/a when the reference rate is 0.",
    },
    {
        "key": "divergence",
        "name": "Divergence",
        "formula": "Highest index - lowest index across the compared audiences",
        "denominator": "None (a difference of indexes)",
        "notes": "Cells with fewer than 30 consumers are left out so small samples don't "
        "create false differences.",
    },
    {
        "key": "lift",
        "name": "Lift",
        "formula": "(Audience rate - reference rate) / reference rate",
        "denominator": "Rate among all consumers",
        "notes": "Index 150 is the same as lift +50%.",
    },
    {
        "key": "bdi",
        "name": "Brand Development Index (BDI)",
        "formula": "(Brand buyers in audience / audience size) / (brand buyers overall / all "
        "consumers) x 100",
        "denominator": "Brand purchase rate among all consumers",
        "notes": "The index of a brand-purchase behavior.",
    },
    {
        "key": "household_penetration",
        "name": "Household penetration",
        "formula": "Households in the audience with at least one member who has the behavior / "
        "households in the audience",
        "denominator": "Distinct households in the audience",
        "notes": "Higher than consumer penetration when behaviors cluster in households.",
    },
    {
        "key": "relative_propensity",
        "name": "Relative purchase propensity",
        "formula": "(Audience average propensity / average for all consumers) x 100",
        "denominator": "Average propensity of all consumers",
        "notes": "Propensity is a synthetic 0-100 modeled score.",
    },
    {
        "key": "overlap_pct",
        "name": "Overlap %",
        "formula": "Shared consumers / consumers in either audience (Jaccard)",
        "denominator": "Union of the two audiences",
        "notes": "Also shown as a share of each audience. Counted from consumer IDs.",
    },
]
