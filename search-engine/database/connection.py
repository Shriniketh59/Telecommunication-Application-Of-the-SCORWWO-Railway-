"""PostgreSQL connection pool (psycopg 3). All queries use bound parameters."""

from contextlib import contextmanager
from typing import Iterator

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import get_settings

_pool: ConnectionPool | None = None


def _configure(conn: psycopg.Connection) -> None:
    settings = get_settings()
    # Read-only session with a hard statement timeout: search can never modify data.
    conn.execute(f"SET statement_timeout = {int(settings.db_statement_timeout_ms)}")
    conn.execute("SET default_transaction_read_only = on")
    conn.commit()


def open_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        settings = get_settings()
        _pool = ConnectionPool(
            conninfo=settings.database_url,
            min_size=settings.db_pool_min,
            max_size=settings.db_pool_max,
            kwargs={"row_factory": dict_row, "autocommit": False},
            configure=_configure,
            open=False,
            name="search-pool",
        )
        _pool.open(wait=True, timeout=15)
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def get_connection() -> Iterator[psycopg.Connection]:
    pool = open_pool()
    with pool.connection() as conn:
        yield conn
