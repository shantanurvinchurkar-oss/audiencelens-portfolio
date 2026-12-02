"""Application settings, loaded from environment variables (see .env.example)."""

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_JWT_SECRET = "dev-only-secret-change-me-in-any-shared-environment"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env", "../.env"), extra="ignore")

    app_name: str = "AudienceLens API"
    environment: str = "development"

    database_url: str = "postgresql+psycopg://audiencelens:audiencelens@localhost:5432/audiencelens"

    # Auth: replace the secret in any shared or deployed environment.
    jwt_secret: str = DEV_JWT_SECRET
    jwt_expiry_minutes: int = 480

    # AI: leave the key empty to run in mock AI mode (no paid API needed).
    anthropic_api_key: str = ""
    anthropic_model: str = "claude-opus-5-5"
    ai_requests_per_minute: int = 10

    # Synthetic data
    # Demo mode enables one-click role sign-in for reviewers. Turn off for private deployments.
    demo_mode: bool = True

    synthetic_seed: int = 42
    synthetic_consumers: int = 25_000

    cors_origins: str = "http://localhost:3000"

    @model_validator(mode="after")
    def _normalize_database_url(self) -> "Settings":
        """Hosting platforms hand out postgres:// URLs; SQLAlchemy needs the psycopg driver."""
        for prefix in ("postgres://", "postgresql://"):
            if self.database_url.startswith(prefix):
                self.database_url = "postgresql+psycopg://" + self.database_url[len(prefix) :]
        return self

    @model_validator(mode="after")
    def _safe_for_production(self) -> "Settings":
        """Refuse to start a production deployment with the development JWT secret."""
        if self.environment == "production" and (
            self.jwt_secret == DEV_JWT_SECRET or len(self.jwt_secret) < 32
        ):
            raise ValueError("Set JWT_SECRET to a random value of 32+ characters in production.")
        return self

    @property
    def ai_mode(self) -> str:
        return "live" if self.anthropic_api_key else "mock"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
