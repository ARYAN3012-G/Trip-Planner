"""Settings, read from trip-planner/.env (never committed)."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]  # trip-planner/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    gemini_fallback_model: str = "gemini-3.5-flash-lite"
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    database_url: str = ""

    unsplash_access_key: str = ""

    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_host: str = "https://cloud.langfuse.com"
    app_env: str = "development"

    # Agent behaviour
    max_fix_rounds: int = 2
    place_radius_km: float = 250.0
    http_timeout_s: float = 20.0
    cors_origins: str = "http://localhost:3000"
    # Extra allowed website origins as a regex, e.g. r"https://.*\.vercel\.app" for Vercel deploys.
    cors_origin_regex: str = ""
    # Per-visitor limits on the endpoints that use AI quota (0 = no limit). Shared free quota needs this.
    plans_per_hour: int = 0
    parses_per_hour: int = 0
    user_agent: str = "TripPilot/0.1 (trip-planner demo)"


@lru_cache
def get_settings() -> Settings:
    return Settings()
