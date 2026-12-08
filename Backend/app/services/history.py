import math
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import FoodEntry, User
from app.schemas import CategoryOut, FoodSummary, MealTypeOut, NutrientOut
from app.services.entries import conditions
from app.timeutils import as_ist


def _group_foods(entries: list[FoodEntry]) -> list[FoodSummary]:
    """Group entries (newest first) by case-insensitive food name.

    The newest entry decides the display name, category and meal type, so the list
    reflects how the user most recently recorded each food.
    """
    grouped: dict[str, FoodSummary] = {}
    for entry in entries:
        key = entry.food_name.casefold()
        existing = grouped.get(key)
        if existing is None:
            grouped[key] = FoodSummary(
                food_name=entry.food_name,
                category=CategoryOut.model_validate(entry.category),
                last_meal_type=MealTypeOut.model_validate(entry.meal_type),
                nutrients=[NutrientOut.model_validate(n) for n in entry.nutrients],
                last_consumed_at=as_ist(entry.consumed_at),
                times_consumed=1,
            )
        else:
            existing.times_consumed += 1
    return list(grouped.values())


def _newest_first(
    db: Session,
    user: User,
    lo: datetime | None = None,
    hi: datetime | None = None,
    category_id: int | None = None,
    meal_type_id: int | None = None,
    q: str | None = None,
    limit: int | None = None,
    nutrient_id: int | None = None,
) -> list[FoodEntry]:
    stmt = (
        select(FoodEntry)
        .where(*conditions(user, lo, hi, category_id, meal_type_id, q, nutrient_id))
        .order_by(FoodEntry.consumed_at.desc(), FoodEntry.id.desc())
    )
    if limit:
        stmt = stmt.limit(limit)
    return list(db.scalars(stmt).unique())


def foods(
    db: Session,
    user: User,
    *,
    lo: datetime | None,
    hi: datetime | None,
    category_id: int | None,
    meal_type_id: int | None,
    nutrient_id: int | None,
    q: str | None,
    sort: str,
    page: int,
    page_size: int,
) -> tuple[list[FoodSummary], int, int]:
    items = _group_foods(_newest_first(db, user, lo, hi, category_id, meal_type_id, q, nutrient_id))
    if sort == "times_consumed":
        items.sort(key=lambda f: (-f.times_consumed, f.food_name.casefold()))
    elif sort == "food_name":
        items.sort(key=lambda f: f.food_name.casefold())
    # default "last_consumed" is already newest first
    total = len(items)
    start = (page - 1) * page_size
    return items[start : start + page_size], total, max(1, math.ceil(total / page_size))


def recent_foods(db: Session, user: User, limit: int, q: str | None) -> list[FoodSummary]:
    # Scanning the latest entries is plenty to find the most recent distinct foods.
    entries = _newest_first(db, user, q=q, limit=2000)
    return _group_foods(entries)[:limit]
