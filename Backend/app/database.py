from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings


def normalize_database_url(url: str) -> str:
    """Neon/Heroku style URLs use postgres:// or postgresql://; use the psycopg 3 driver."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


_url = normalize_database_url(settings.database_url)
_connect_args = {"check_same_thread": False} if _url.startswith("sqlite") else {}

engine = create_engine(_url, pool_pre_ping=True, connect_args=_connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False)
