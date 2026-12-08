import math
from collections import Counter
from datetime import date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import DomainError
from app.models import FoodCategory, FoodEntry, MealType, User, Nutrient
from app.schemas import DayCount, EntryCreate, EntryUpdate
from app.timeutils import day_bounds, local_date

SORT_COLUMNS = {
    "consumed_at": FoodEntry.consumed_at,
    "food_name": func.lower(FoodEntry.food_name),
    "created_at": FoodEntry.created_at,
}


def escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def conditions(
    user: User,
    lo: datetime | None = None,
    hi: datetime | None = None,
    category_id: int | None = None,
    meal_type_id: int | None = None,
    q: str | None = None,
    nutrient_id: int | None = None,
) -> list:
    conds = [FoodEntry.user_id == user.id]
    if lo is not None:
        conds.append(FoodEntry.consumed_at >= lo)
    if hi is not None:
        conds.append(FoodEntry.consumed_at < hi)
    if category_id is not None:
        conds.append(FoodEntry.category_id == category_id)
    if meal_type_id is not None:
        conds.append(FoodEntry.meal_type_id == meal_type_id)
    if nutrient_id is not None:
        conds.append(FoodEntry.nutrients.any(Nutrient.id == nutrient_id))
    if q and q.strip():
        pattern = f"%{escape_like(q.strip().lower())}%"
        conds.append(func.lower(FoodEntry.food_name).like(pattern, escape="\\"))
    return conds


def _check_refs(db: Session, user: User, category_id: int, meal_type_id: int) -> None:
    category = db.get(FoodCategory, category_id)
    if category is None or (category.user_id is not None and category.user_id != user.id):
        raise DomainError(404, "Category not found")
    if db.get(MealType, meal_type_id) is None:
        raise DomainError(404, "Meal type not found")


def _resolve_nutrients(db, ids):
    if not ids: return []
    found = list(db.scalars(select(Nutrient).where(Nutrient.id.in_(ids)).order_by(Nutrient.display_order)))
    if len(found) != len(set(ids)): raise DomainError(404, "Nutrient not found")
    return found


def create_entries(db: Session, user: User, items: list[EntryCreate]) -> list[FoodEntry]:
    rows: list[FoodEntry] = []
    for item in items:
        _check_refs(db, user, item.category_id, item.meal_type_id)
        nutrients = _resolve_nutrients(db, item.nutrient_ids)
        entry = FoodEntry(
            user_id=user.id, nutrients=nutrients, **item.model_dump(exclude={"nutrient_ids"})
        )
        db.add(entry)
        rows.append(entry)
    db.commit()
    for entry in rows:
        db.refresh(entry)
    return rows


def get_entry(db: Session, user: User, entry_id: int) -> FoodEntry:
    entry = db.scalar(
        select(FoodEntry).where(FoodEntry.id == entry_id, FoodEntry.user_id == user.id)
    )
    if entry is None:
        raise DomainError(404, "Food entry not found")
    return entry


def update_entry(db: Session, user: User, entry_id: int, data: EntryUpdate) -> FoodEntry:
    entry = get_entry(db, user, entry_id)
    _check_refs(db, user, data.category_id, data.meal_type_id)
    entry.nutrients = _resolve_nutrients(db, data.nutrient_ids)
    for field, value in data.model_dump(exclude={"nutrient_ids"}).items():
        setattr(entry, field, value)
    db.commit()
    db.refresh(entry)
    return entry


def delete_entry(db: Session, user: User, entry_id: int) -> None:
    entry = get_entry(db, user, entry_id)
    db.delete(entry)
    db.commit()


def list_entries(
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
    order: str,
    page: int,
    page_size: int,
) -> tuple[list[FoodEntry], int, int]:
    conds = conditions(user, lo, hi, category_id, meal_type_id, q, nutrient_id)
    total = db.scalar(select(func.count(FoodEntry.id)).where(*conds)) or 0
    column = SORT_COLUMNS[sort]
    ordering = column.asc() if order == "asc" else column.desc()
    stmt = (
        select(FoodEntry)
        .where(*conds)
        .order_by(ordering, FoodEntry.id.desc())
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    items = list(db.scalars(stmt).unique())
    return items, total, max(1, math.ceil(total / page_size))


def entries_between(
    db: Session, user: User, lo: datetime | None, hi: datetime | None
) -> list[FoodEntry]:
    """All entries in [lo, hi), oldest first. Used by dashboard and analytics."""
    stmt = (
        select(FoodEntry)
        .where(*conditions(user, lo, hi))
        .order_by(FoodEntry.consumed_at.asc(), FoodEntry.id.asc())
    )
    return list(db.scalars(stmt).unique())


def entry_dates_for_month(db: Session, user: User, month: str, tz: ZoneInfo) -> list[DayCount]:
    """Per-day counts for a 'YYYY-MM' month, so the calendar can mark logged days."""
    year, mon = (int(part) for part in month.split("-"))
    first = date(year, mon, 1)
    nxt = date(year + (mon == 12), mon % 12 + 1, 1)
    lo = day_bounds(first, tz)[0]
    hi = day_bounds(nxt, tz)[0]
    stamps = db.scalars(
        select(FoodEntry.consumed_at).where(*conditions(user, lo, hi))
    ).all()
    counts = Counter(local_date(s, tz) for s in stamps)
    return [DayCount(date=d, count=c) for d, c in sorted(counts.items())]
