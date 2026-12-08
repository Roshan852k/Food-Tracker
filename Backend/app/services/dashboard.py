from collections import Counter
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants import CAT_DRINKS, CAT_FRUITS, CAT_MEALS, CAT_VEGETABLES
from app.models import FoodEntry, User
from app.schemas import (
    DailyCounts,
    DailyDashboard,
    DayCount,
    EntryOut,
    MealTypeOut,
    Summary,
    TimelineGroup,
)
from app.services.entries import conditions, entries_between
from app.timeutils import as_utc, day_bounds, local_date, today_local


def daily(db: Session, user: User, day: date, tz: ZoneInfo) -> DailyDashboard:
    lo, hi = day_bounds(day, tz)
    entries = entries_between(db, user, lo, hi)

    groups: dict[int, list[FoodEntry]] = {}
    for entry in entries:
        groups.setdefault(entry.meal_type_id, []).append(entry)

    by_category = Counter(e.category.name for e in entries)
    counts = DailyCounts(
        total=len(entries),
        meals=len(groups),
        fruits=by_category[CAT_FRUITS],
        vegetables=by_category[CAT_VEGETABLES],
        protein_rich=sum(1 for e in entries if any(n.name == "Proteins" for n in e.nutrients)),
        meal_types_logged=len({e.meal_type_id for e in entries}),
    )

    groups: dict[int, list[FoodEntry]] = {}
    for entry in entries:  # already oldest first
        groups.setdefault(entry.meal_type_id, []).append(entry)
    timeline = [
        TimelineGroup(
            meal_type=MealTypeOut.model_validate(items[0].meal_type),
            first_time=as_utc(items[0].consumed_at),
            entries=[EntryOut.model_validate(e) for e in items],
        )
        for items in sorted(groups.values(), key=lambda g: g[0].meal_type.display_order)
    ]
    return DailyDashboard(
        date=day,
        is_future=day > today_local(tz),
        counts=counts,
        timeline=timeline,
    )


def summary(db: Session, user: User, days: int, tz: ZoneInfo) -> Summary:
    today = today_local(tz)
    # Fetch a year of timestamps once; used for both the window stats and the streak.
    year_start = day_bounds(today - timedelta(days=364), tz)[0]
    stamps = db.scalars(
        select(FoodEntry.consumed_at).where(*conditions(user, lo=year_start))
    ).all()
    per_day = Counter(local_date(s, tz) for s in stamps)

    window = [today - timedelta(days=i) for i in range(days - 1, -1, -1)]
    recent = [DayCount(date=d, count=per_day.get(d, 0)) for d in window]
    total = sum(item.count for item in recent)
    days_logged = sum(1 for item in recent if item.count)

    # Streak: consecutive logged days ending today (or yesterday if today is still empty).
    cursor = today if per_day.get(today) else today - timedelta(days=1)
    streak = 0
    while per_day.get(cursor):
        streak += 1
        cursor -= timedelta(days=1)

    return Summary(
        range_days=days,
        total_entries=total,
        days_logged=days_logged,
        avg_per_day=round(total / days, 1),
        current_streak=streak,
        last_logged_date=max(per_day) if per_day else None,
        recent_days=recent,
    )
