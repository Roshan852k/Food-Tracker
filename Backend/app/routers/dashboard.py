from datetime import date

from fastapi import APIRouter, Query

from app.deps import DB, TZ, CurrentUser
from app.schemas import DailyDashboard, Summary
from app.services import dashboard as svc
from app.timeutils import today_local

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/daily", response_model=DailyDashboard)
def daily(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    day: date | None = Query(default=None, alias="date", description="Defaults to today"),
):
    return svc.daily(db, user, day or today_local(tz), tz)


@router.get("/summary", response_model=Summary)
def summary(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    days: int = Query(default=7, ge=1, le=90),
):
    return svc.summary(db, user, days, tz)
