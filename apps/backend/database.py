from collections.abc import Generator
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from settings import get_settings


@lru_cache
def get_engine():
    database_url = get_settings().database_url
    if not database_url:
        raise HTTPException(status_code=503, detail="DATABASE_URL is not configured")
    return create_engine(
        database_url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 5},
    )


@lru_cache
def get_session_factory():
    return sessionmaker(bind=get_engine(), autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    try:
        session = get_session_factory()()
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=503, detail="PostgreSQL is unavailable") from error
    try:
        yield session
    finally:
        session.close()
