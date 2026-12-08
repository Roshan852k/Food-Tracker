from datetime import date
from typing import Literal

from fastapi import APIRouter, Query

from app.deps import DB, TZ, CurrentUser
from app.schemas import FoodPage, FoodSummary
from app.services import history as svc
from app.timeutils import range_bounds

router = APIRouter(prefix="/history", tags=["history"])


@router.get("", response_model=FoodPage)
def food_history(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    q: str | None = Query(default=None, max_length=120),
    category_id: int | None = None,
    meal_type_id: int | None = None,
    nutrient_id: int | None = None,
    start: date | None = None,
    end: date | None = None,
    sort: Literal["last_consumed", "times_consumed", "food_name"] = "last_consumed",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    """Distinct foods with their last recorded date and how often they were recorded."""
    lo, hi = range_bounds(start, end, tz)
    items, total, pages = svc.foods(
        db,
        user,
        lo=lo,
        hi=hi,
        category_id=category_id,
        meal_type_id=meal_type_id,
        nutrient_id=nutrient_id,
        q=q,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    return FoodPage(items=items, total=total, page=page, page_size=page_size, pages=pages)


@router.get("/recent-foods", response_model=list[FoodSummary])
def recent_foods(
    db: DB,
    user: CurrentUser,
    q: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=12, ge=1, le=500),
):
    return svc.recent_foods(db, user, limit, q)
