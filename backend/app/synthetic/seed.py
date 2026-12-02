"""Load the synthetic dataset and demo records into PostgreSQL.

Usage:  uv run python -m app.synthetic.seed [--seed 42] [--consumers 25000]

This wipes and reloads all AudienceLens tables. It never touches any other database.
"""

import argparse
import io
import json
import time
from datetime import UTC, datetime, timedelta

import bcrypt
import numpy as np
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.core.config import get_settings
from app.db import get_engine
from app.synthetic.catalog import BRANDS, SEGMENTS
from app.synthetic.generator import SyntheticDataset, generate
from app.widgets.defaults import DEFAULT_LAYOUTS

DATA_TABLES = (
    "activations",
    "audit_log",
    "integrations",
    "saved_views",
    "custom_metrics",
    "widget_configs",
    "report_versions",
    "report_segments",
    "reports",
    "users",
    "consumer_attributes",
    "segment_memberships",
    "consumers",
    "households",
    "attributes",
    "brands",
    "segments",
)

DEMO_PASSWORD = "demo1234"  # demo-only accounts; documented in README
DEMO_USERS = (
    ("viewer@audiencelens.demo", "Riley Brand Viewer", "brand_viewer"),
    ("consultant@audiencelens.demo", "Morgan Analytics Consultant", "analytics_consultant"),
    ("operator@audiencelens.demo", "Jordan Activation Operator", "activation_operator"),
    ("admin@audiencelens.demo", "Casey Administrator", "administrator"),
)

DEMO_REPORTS = (
    # slug, code, name, description, brand key, status, segment keys
    (
        "total-market-landscape",
        "AL-RPT-1001",
        "Total Market Consumer Landscape",
        "All eight fictional segments across the full synthetic population.",
        None,
        "published",
        [s.key for s in SEGMENTS],
    ),
    (
        "peakform-growth-audiences",
        "AL-RPT-1002",
        "Peakform Athletics Growth Audiences",
        "Where the fictional Peakform Athletics brand can find its next customers.",
        "peakform",
        "published",
        ["active_lifestyle", "health_wellness", "premium_enthusiasts", "digital_first"],
    ),
    (
        "golden-orchard-shopper-study",
        "AL-RPT-1003",
        "Golden Orchard Organics Shopper Study",
        "Organic snack shoppers compared with value-focused households.",
        "golden_orchard",
        "draft",
        ["health_wellness", "eco_conscious", "premium_enthusiasts", "value_conscious"],
    ),
    (
        "holiday-convenience-planner",
        "AL-RPT-1004",
        "Holiday Convenience Planner",
        "Busy, digital, and deal-driven holiday shoppers.",
        None,
        "updated_draft",
        ["convenience_shoppers", "digital_first", "value_conscious", "brand_loyalists"],
    ),
)

DEMO_INTEGRATIONS = (
    ("signalpath_social", "Signalpath Social (Simulated)", "Paid social", True),
    ("beaconry_display", "Beaconry Display Network (Simulated)", "Programmatic display", True),
    ("mailloop_email", "Mailloop Email (Simulated)", "Email", False),
    ("searchlight_ads", "Searchlight Ads (Simulated)", "Paid search", False),
    ("tunewave_audio", "Tunewave Audio Ads (Simulated)", "Streaming audio", False),
)


def _copy(conn, table: str, columns: list[str], rows) -> None:
    buf = io.StringIO()
    for row in rows:
        buf.write("\t".join("\\N" if v is None else str(v) for v in row))
        buf.write("\n")
    buf.seek(0)
    with conn.cursor() as cur, cur.copy(f"COPY {table} ({', '.join(columns)}) FROM STDIN") as copy:
        copy.write(buf.read())


def load(engine: Engine, ds: SyntheticDataset) -> dict[str, int]:
    now = datetime.now(UTC)
    with engine.begin() as sa_conn:
        sa_conn.execute(text(f"TRUNCATE {', '.join(DATA_TABLES)} RESTART IDENTITY CASCADE"))

        seg_ids = {s.key: i for i, s in enumerate(SEGMENTS, start=1)}
        sa_conn.execute(
            text(
                "INSERT INTO segments (id, key, name, description, color, definition) "
                "VALUES (:id, :key, :name, :description, :color, :definition)"
            ),
            [
                dict(
                    id=seg_ids[s.key],
                    key=s.key,
                    name=s.name,
                    description=s.description,
                    color=s.color,
                    definition=s.definition,
                )
                for s in SEGMENTS
            ],
        )
        brand_ids = {b.key: i for i, b in enumerate(BRANDS, start=1)}
        sa_conn.execute(
            text(
                "INSERT INTO brands (id, key, name, category, price_tier, description) "
                "VALUES (:id, :key, :name, :category, :price_tier, :description)"
            ),
            [
                dict(
                    id=brand_ids[b.key],
                    key=b.key,
                    name=b.name,
                    category=b.category,
                    price_tier=b.price_tier,
                    description=b.description,
                )
                for b in BRANDS
            ],
        )
        sa_conn.execute(
            text(
                "INSERT INTO attributes (id, key, label, section, category, description, "
                "brand_id) VALUES (:id, :key, :label, :section, :category, :description, "
                ":brand_id)"
            ),
            [
                dict(
                    id=i,
                    key=a.key,
                    label=a.label,
                    section=a.section,
                    category=a.category,
                    description=a.description,
                    brand_id=brand_ids.get(a.key.removeprefix("brand_"))
                    if a.key.startswith("brand_")
                    else None,
                )
                for i, a in enumerate(ds.attributes, start=1)
            ],
        )

        raw = sa_conn.connection.driver_connection
        h = ds.households
        _copy(
            raw,
            "households",
            [
                "id",
                "region",
                "state",
                "household_size",
                "household_income",
                "income_band",
                "has_children",
                "urbanicity",
            ],
            h[
                [
                    "id",
                    "region",
                    "state",
                    "household_size",
                    "household_income",
                    "income_band",
                    "has_children",
                    "urbanicity",
                ]
            ].itertuples(index=False),
        )
        c = ds.consumers.copy()
        c["primary_segment_id"] = c["primary_segment_key"].map(seg_ids).astype("Int64")
        c["primary_segment_id"] = (
            c["primary_segment_id"].astype(object).where(c["primary_segment_id"].notna(), None)
        )
        cols = [
            "id",
            "consumer_code",
            "household_id",
            "age",
            "generation",
            "gender",
            "region",
            "state",
            "income_band",
            "household_income",
            "household_size",
            "purchase_frequency",
            "online_shopping_share",
            "purchase_propensity",
            "primary_segment_id",
        ]
        _copy(raw, "consumers", cols, c[cols].itertuples(index=False))
        m = ds.memberships
        _copy(
            raw,
            "segment_memberships",
            ["segment_id", "consumer_id", "affinity_score"],
            zip(m["segment_key"].map(seg_ids), m["consumer_id"], m["affinity_score"], strict=True),
        )
        rows, cols_ = np.nonzero(ds.behavior_matrix)
        consumer_ids = c["id"].to_numpy()
        _copy(
            raw,
            "consumer_attributes",
            ["consumer_id", "attribute_id"],
            zip(consumer_ids[rows], cols_ + 1, strict=True),
        )

        pw = bcrypt.hashpw(DEMO_PASSWORD.encode(), bcrypt.gensalt(rounds=10)).decode()
        sa_conn.execute(
            text(
                "INSERT INTO users (email, display_name, role, password_hash, is_active, "
                "created_at, updated_at) VALUES (:e, :n, :r, :p, true, :t, :t)"
            ),
            [dict(e=e, n=n, r=r, p=pw, t=now) for e, n, r in DEMO_USERS],
        )
        for i, (slug, code, name, desc, brand, status, segs) in enumerate(DEMO_REPORTS):
            updated = now - timedelta(days=3 * (i + 1))
            published_version = 1 if status in ("published", "updated_draft") else None
            rid = sa_conn.execute(
                text(
                    "INSERT INTO reports (slug, report_code, name, description, brand_id, "
                    "status, published_version, owner_id, created_at, updated_at) VALUES "
                    "(:slug, :code, :name, :desc, :brand, :status, :pv, 2, :c, :u) "
                    "RETURNING id"
                ),
                dict(
                    slug=slug,
                    code=code,
                    name=name,
                    desc=desc,
                    brand=brand_ids.get(brand) if brand else None,
                    status=status,
                    pv=published_version,
                    c=updated - timedelta(days=20),
                    u=updated,
                ),
            ).scalar_one()
            sa_conn.execute(
                text(
                    "INSERT INTO report_segments (report_id, segment_id, position) "
                    "VALUES (:r, :s, :p)"
                ),
                [dict(r=rid, s=seg_ids[k], p=p) for p, k in enumerate(segs)],
            )
            sa_conn.execute(
                text(
                    "INSERT INTO widget_configs (widget_key, report_id, tab, section, "
                    "widget_type, title, description, data_source, config, position, "
                    "created_at, updated_at) VALUES (:k, :r, :tab, :sec, :t, :title, :d, "
                    ":src, CAST(:cfg AS JSON), :pos, :now, :now)"
                ),
                [
                    dict(
                        k=w["widget_key"],
                        r=rid,
                        tab=tab,
                        sec=w["section"],
                        t=w["widget_type"],
                        title=w["title"],
                        d=w["description"],
                        src=w["data_source"],
                        cfg=json.dumps(w["config"]),
                        pos=pos,
                        now=now,
                    )
                    for tab, widgets in DEFAULT_LAYOUTS.items()
                    for pos, w in enumerate(widgets)
                ],
            )
            if published_version:
                cols = (
                    "id, widget_key, tab, section, widget_type, title, description, "
                    "data_source, config, position"
                )
                rows = sa_conn.execute(
                    text(
                        f"SELECT {cols} FROM widget_configs WHERE report_id = :r ORDER BY position"
                    ),
                    dict(r=rid),
                ).mappings()
                layout: dict[str, list[dict]] = {"overview": [], "persona": []}
                for row in rows:
                    layout[row["tab"]].append(dict(row))
                sa_conn.execute(
                    text(
                        "INSERT INTO report_versions (report_id, version, snapshot, "
                        "change_summary, published_by, published_at) VALUES "
                        "(:r, 1, CAST(:snap AS JSON), 'Initial publication', 2, :t)"
                    ),
                    dict(r=rid, snap=json.dumps({"segments": segs, "widgets": layout}), t=updated),
                )
            if status == "updated_draft":
                # A pending, unpublished edit so the demo shows "Unpublished changes".
                sa_conn.execute(
                    text(
                        "UPDATE widget_configs SET title = 'Holiday shopper summary' "
                        "WHERE report_id = :r AND tab = 'overview' AND widget_type = 'narrative'"
                    ),
                    dict(r=rid),
                )
        sa_conn.execute(
            text(
                "INSERT INTO integrations (key, name, channel, enabled, config, created_at, "
                "updated_at) VALUES (:k, :n, :c, :e, CAST('{\"simulated\": true}' AS JSON), "
                ":t, :t)"
            ),
            [dict(k=k, n=n, c=ch, e=e, t=now) for k, n, ch, e in DEMO_INTEGRATIONS],
        )
        for table in ("households", "consumers", "attributes", "segments", "brands"):
            sa_conn.execute(
                text(
                    f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), "
                    f"(SELECT COALESCE(MAX(id), 1) FROM {table}))"
                )
            )
        sa_conn.execute(text("ANALYZE"))

    return {
        "households": len(ds.households),
        "consumers": len(ds.consumers),
        "segments": len(SEGMENTS),
        "segment_memberships": len(ds.memberships),
        "attributes": len(ds.attributes),
        "consumer_attributes": int(ds.behavior_matrix.sum()),
        "brands": len(BRANDS),
        "reports": len(DEMO_REPORTS),
        "users": len(DEMO_USERS),
        "integrations": len(DEMO_INTEGRATIONS),
    }


def main() -> None:
    settings = get_settings()
    parser = argparse.ArgumentParser(description="Seed AudienceLens with synthetic data")
    parser.add_argument("--seed", type=int, default=settings.synthetic_seed)
    parser.add_argument("--consumers", type=int, default=settings.synthetic_consumers)
    args = parser.parse_args()

    start = time.perf_counter()
    ds = generate(seed=args.seed, n_consumers=args.consumers)
    counts = load(get_engine(), ds)
    elapsed = time.perf_counter() - start
    print(f"Seeded AudienceLens (seed={args.seed}) in {elapsed:.1f}s")
    for k, v in counts.items():
        print(f"  {k:<22} {v:>9,}")


if __name__ == "__main__":
    main()
