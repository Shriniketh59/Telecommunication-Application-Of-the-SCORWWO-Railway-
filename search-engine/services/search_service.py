"""
Landline search against PostgreSQL.

Ranking: exact match first, then numbers starting with the query, then numbers
containing it. Index usage:
  - exact:    UNIQUE btree on landline_number
  - prefix:   btree (landline_number text_pattern_ops) WHERE is_public
  - contains: GIN (landline_number gin_trgm_ops)
Only rows with is_public = TRUE are ever returned.
"""

import math
import time

from database.connection import get_connection
from models.schemas import LandlineResult, SearchResponse, Suggestion, SuggestResponse
from services.normalizer import MIN_SUGGEST_DIGITS, normalize_landline

PUBLIC_COLUMNS = """
    landline_number, department, office_name, railway_division,
    location, section, operational_status::text AS operational_status
"""

_SEARCH_SQL = f"""
    SELECT {PUBLIC_COLUMNS},
           CASE
             WHEN landline_number = %(digits)s THEN 'exact'
             WHEN landline_number LIKE %(prefix)s THEN 'prefix'
             ELSE 'partial'
           END AS match_type,
           COUNT(*) OVER () AS total_count
      FROM landlines
     WHERE is_public = TRUE
       AND landline_number LIKE %(contains)s
     ORDER BY CASE
                WHEN landline_number = %(digits)s THEN 0
                WHEN landline_number LIKE %(prefix)s THEN 1
                ELSE 2
              END,
              length(landline_number),
              landline_number
     LIMIT %(limit)s OFFSET %(offset)s
"""

_COUNT_SQL = """
    SELECT COUNT(*) AS total_count
      FROM landlines
     WHERE is_public = TRUE AND landline_number LIKE %(contains)s
"""

_SUGGEST_SQL = """
    (SELECT landline_number, office_name, railway_division, 0 AS rank
       FROM landlines
      WHERE is_public = TRUE AND landline_number LIKE %(prefix)s
      ORDER BY landline_number
      LIMIT %(limit)s)
    UNION ALL
    (SELECT landline_number, office_name, railway_division, 1 AS rank
       FROM landlines
      WHERE is_public = TRUE
        AND %(allow_contains)s
        AND landline_number LIKE %(contains)s
        AND landline_number NOT LIKE %(prefix)s
      ORDER BY landline_number
      LIMIT %(limit)s)
    ORDER BY rank, landline_number
    LIMIT %(limit)s
"""


def search_landlines(raw_query: str, page: int = 1, page_size: int = 10) -> SearchResponse:
    started = time.perf_counter()
    query = normalize_landline(raw_query)
    digits = query.digits

    params = {
        "digits": digits,
        "prefix": f"{digits}%",
        "contains": f"%{digits}%",  # digits only, so no LIKE wildcards to escape
        "limit": page_size,
        "offset": (page - 1) * page_size,
    }

    with get_connection() as conn:
        rows = conn.execute(_SEARCH_SQL, params).fetchall()
        if rows:
            total = int(rows[0]["total_count"])
        elif page > 1:
            # Past the last page: still report the real total.
            total = int(conn.execute(_COUNT_SQL, params).fetchone()["total_count"])
        else:
            total = 0

    results = [
        LandlineResult(**{k: v for k, v in row.items() if k != "total_count"}) for row in rows
    ]
    return SearchResponse(
        query=raw_query,
        normalized_query=digits,
        exact_match=any(r.match_type == "exact" for r in results),
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
        took_ms=round((time.perf_counter() - started) * 1000, 2),
        results=results,
    )


def suggest_landlines(raw_query: str, limit: int = 8) -> SuggestResponse:
    query = normalize_landline(raw_query, min_digits=MIN_SUGGEST_DIGITS)
    digits = query.digits
    params = {
        "prefix": f"{digits}%",
        "contains": f"%{digits}%",
        # Trigram "contains" needs >= 3 chars to use the index efficiently.
        "allow_contains": len(digits) >= 3,
        "limit": limit,
    }
    with get_connection() as conn:
        rows = conn.execute(_SUGGEST_SQL, params).fetchall()

    return SuggestResponse(
        query=raw_query,
        suggestions=[
            Suggestion(
                landline_number=r["landline_number"],
                office_name=r["office_name"],
                railway_division=r["railway_division"],
            )
            for r in rows
        ],
    )


def database_ok() -> bool:
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1").fetchone()
        return True
    except Exception:  # noqa: BLE001 - health check must not raise
        return False
