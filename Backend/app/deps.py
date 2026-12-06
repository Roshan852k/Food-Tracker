"""Shared FastAPI dependencies.

Authentication is intentionally disabled (single-user mode): `get_current_user` always returns
one local user. To add Google OAuth/JWT later, replace only this function - every service
already takes the user as a parameter and filters on user_id.
"""

from collections.abc import Iterator
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.models import User
from app.timeutils import get_zone


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db


DB = Annotated[Session, Depends(get_db)]


def get_current_user(db: DB) -> User:
    user = db.scalar(select(User).where(User.email == settings.default_user_email))
    if user is None:
        user = User(email=settings.default_user_email, name=settings.default_user_name)
        db.add(user)
        db.commit()
        db.refresh(user)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_tz(
    tz: str | None = Query(default=None, description="IANA timezone, e.g. Asia/Kolkata"),
) -> ZoneInfo:
    return get_zone(tz)


TZ = Annotated[ZoneInfo, Depends(get_tz)]
