"""First-start setup for hosted deployments: seed only when the database has no reports.

Run after `alembic upgrade head`. Safe to run on every start; it never wipes existing data.
"""

from sqlalchemy import inspect, text

from app.db import get_engine
from app.synthetic import seed


def main() -> None:
    engine = get_engine()
    if "reports" in inspect(engine).get_table_names():
        with engine.connect() as c:
            if c.execute(text("SELECT count(*) FROM reports")).scalar():
                print("Database already seeded; skipping.")
                return
    print("Empty database: loading the synthetic dataset.")
    seed.main()


if __name__ == "__main__":
    main()
