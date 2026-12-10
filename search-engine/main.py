"""
Entry point for the Railway Landline Search Service.

    python main.py                       # uses SEARCH_HOST / SEARCH_PORT (default 127.0.0.1:8000)
    uvicorn main:app --host 127.0.0.1 --port 8000

Bind to 127.0.0.1 (or a private network): this service must not be publicly reachable.
"""

import logging

import uvicorn

from app.api import create_app
from app.config import get_settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = create_app()

if __name__ == "__main__":
    settings = get_settings()
    uvicorn.run("main:app", host=settings.host, port=settings.port, reload=not settings.is_production)
