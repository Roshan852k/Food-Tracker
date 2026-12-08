from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query

from app.deps import DB, TZ, CurrentUser
from app.schemas import DistributionOut, MostConsumedOut, TrendsOut
from app.services import analytics as svc

router = APIRouter(prefix="/analytics", tags=["analytics"])

Period = Annotated[
    Literal["daily", "weekly", "monthly"],
    Query(description="daily = 1 day, weekly = 7 days, monthly = 30 days, ending on `date`"),
]
Anchor = Annotated[date | None, Query(alias="date", description="Last day of the window; defaults to today")]


@router.get("/category-distribution", response_model=DistributionOut)
def category_distribution(
    db: DB, user: CurrentUser, tz: TZ, period: Period = "weekly", anchor: Anchor = None
):
    return svc.category_distribution(db, user, period, anchor, tz)


@router.get("/meal-distribution", response_model=DistributionOut)
def meal_distribution(
    db: DB, user: CurrentUser, tz: TZ, period: Period = "weekly", anchor: Anchor = None
):
    return svc.meal_distribution(db, user, period, anchor, tz)


@router.get("/nutrient-distribution", response_model=DistributionOut)
def nutrient_distribution(
    db: DB, user: CurrentUser, tz: TZ, period: Period = "weekly", anchor: Anchor = None
):
    return svc.nutrient_distribution(db, user, period, anchor, tz)


@router.get("/consumption-trends", response_model=TrendsOut)
def consumption_trends(
    db: DB, user: CurrentUser, tz: TZ, period: Period = "weekly", anchor: Anchor = None
):
    return svc.consumption_trends(db, user, period, anchor, tz)


@router.get("/most-consumed-foods", response_model=MostConsumedOut)
def most_consumed_foods(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    period: Period = "weekly",
    anchor: Anchor = None,
    category: str | None = Query(default=None, description="Category name, e.g. Fruits"),
    limit: int = Query(default=10, ge=1, le=50),
):
    return svc.most_consumed(db, user, period, anchor, tz, category, limit)
