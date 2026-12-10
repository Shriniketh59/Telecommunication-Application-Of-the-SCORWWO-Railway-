"""Internal API-key authentication: only the Node.js gateway may call this service."""

import hmac

from fastapi import Header, HTTPException, status

from app.config import get_settings


def require_internal_key(x_internal_api_key: str | None = Header(default=None)) -> None:
    expected = get_settings().search_service_api_key
    if not x_internal_api_key or not hmac.compare_digest(x_internal_api_key, expected):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
