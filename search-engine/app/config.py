"""Service configuration, loaded from environment variables / .env."""

from functools import lru_cache
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(".env",), env_file_encoding="utf-8", extra="ignore")

    database_url: str = Field(..., alias="DATABASE_URL")
    search_service_api_key: str = Field(..., alias="SEARCH_SERVICE_API_KEY", min_length=16)
    environment: str = Field("development", alias="ENVIRONMENT")
    host: str = Field("127.0.0.1", alias="SEARCH_HOST")
    port: int = Field(8000, alias="SEARCH_PORT")
    db_pool_min: int = Field(1, alias="DB_POOL_MIN")
    db_pool_max: int = Field(10, alias="DB_POOL_MAX")
    db_statement_timeout_ms: int = Field(3000, alias="DB_STATEMENT_TIMEOUT_MS")

    @field_validator("database_url")
    @classmethod
    def strip_prisma_params(cls, value: str) -> str:
        """Prisma URLs carry `?schema=public`, which libpq rejects. Drop non-libpq params."""
        parts = urlsplit(value)
        allowed = {"sslmode", "sslrootcert", "sslcert", "sslkey", "connect_timeout", "application_name"}
        query = urlencode([(k, v) for k, v in parse_qsl(parts.query) if k in allowed])
        return urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment))

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
