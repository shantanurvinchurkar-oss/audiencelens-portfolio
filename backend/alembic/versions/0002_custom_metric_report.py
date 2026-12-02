"""Link custom metrics to the report they belong to.

Revision ID: 0002
Revises: 0001
"""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("custom_metrics", sa.Column("report_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_custom_metrics_report_id",
        "custom_metrics",
        "reports",
        ["report_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_custom_metrics_report_id", "custom_metrics", ["report_id"])


def downgrade() -> None:
    op.drop_index("ix_custom_metrics_report_id", table_name="custom_metrics")
    op.drop_constraint("fk_custom_metrics_report_id", "custom_metrics", type_="foreignkey")
    op.drop_column("custom_metrics", "report_id")
