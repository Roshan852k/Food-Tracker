from datetime import date
from typing import Literal

from fastapi import APIRouter, Query, Response, status

from app.deps import DB, TZ, CurrentUser
from app.schemas import (
    DayCount,
    EntryBulkCreate,
    EntryCreate,
    EntryOut,
    EntryPage,
    EntryUpdate,
)
from app.services import entries as svc
from app.timeutils import range_bounds

router = APIRouter(prefix="/food-entries", tags=["food entries"])


@router.get("", response_model=EntryPage)
def list_entries(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    start: date | None = Query(default=None, description="First local date (inclusive)"),
    end: date | None = Query(default=None, description="Last local date (inclusive)"),
    category_id: int | None = None,
    meal_type_id: int | None = None,
    nutrient_id: int | None = None,
    q: str | None = Query(default=None, max_length=120, description="Search in food name"),
    sort: Literal["consumed_at", "food_name", "created_at"] = "consumed_at",
    order: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    lo, hi = range_bounds(start, end, tz)
    items, total, pages = svc.list_entries(
        db,
        user,
        lo=lo,
        hi=hi,
        category_id=category_id,
        meal_type_id=meal_type_id,
        nutrient_id=nutrient_id,
        q=q,
        sort=sort,
        order=order,
        page=page,
        page_size=page_size,
    )
    return EntryPage(
        items=[EntryOut.model_validate(e) for e in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


# Fixed paths must be declared before "/{entry_id}".
@router.get("/dates", response_model=list[DayCount])
def logged_dates(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    month: str = Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="YYYY-MM"),
):
    """Per-day entry counts for one month (drives the calendar dots)."""
    return svc.entry_dates_for_month(db, user, month, tz)


@router.post("/bulk", response_model=list[EntryOut], status_code=status.HTTP_201_CREATED)
def create_bulk(body: EntryBulkCreate, db: DB, user: CurrentUser):
    return svc.create_entries(db, user, body.items)


@router.post("", response_model=EntryOut, status_code=status.HTTP_201_CREATED)
def create_entry(body: EntryCreate, db: DB, user: CurrentUser):
    return svc.create_entries(db, user, [body])[0]


@router.get("/{entry_id}", response_model=EntryOut)
def get_entry(entry_id: int, db: DB, user: CurrentUser):
    return svc.get_entry(db, user, entry_id)


@router.put("/{entry_id}", response_model=EntryOut)
def update_entry(entry_id: int, body: EntryUpdate, db: DB, user: CurrentUser):
    return svc.update_entry(db, user, entry_id, body)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(entry_id: int, db: DB, user: CurrentUser):
    svc.delete_entry(db, user, entry_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
