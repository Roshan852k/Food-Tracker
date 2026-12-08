"""Analytics are simple counts of recorded entries - no quantities or nutrition."""

from collections import Counter
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import FoodEntry, User
from app.schemas import (
    CategoryTrend,
    DayCount,
    DistributionOut,
    LabelCount,
    MostConsumedOut,
    TopFood,
    TrendBucket,
    TrendsOut,
)
from app.services.categories import list_meal_types, list_nutrients
from app.services.entries import entries_between
from app.timeutils import as_utc, day_bounds, local_date, today_local

PERIOD_DAYS = {"daily": 1, "weekly": 7, "monthly": 30}
WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _window(period: str, anchor: date | None, tz: ZoneInfo) -> tuple[date, date]:
    end = anchor or today_local(tz)
    return end - timedelta(days=PERIOD_DAYS[period] - 1), end


def _load(db: Session, user: User, start: date, end: date, tz: ZoneInfo) -> list[FoodEntry]:
    lo = day_bounds(start, tz)[0]
    hi = day_bounds(end, tz)[1]
    return entries_between(db, user, lo, hi)


def category_distribution(
    db: Session, user: User, period: str, anchor: date | None, tz: ZoneInfo
) -> DistributionOut:
    start, end = _window(period, anchor, tz)
    entries = _load(db, user, start, end, tz)
    counts = Counter(e.category.name for e in entries)
    items = [LabelCount(label=name, count=n) for name, n in counts.most_common()]
    return DistributionOut(period=period, start=start, end=end, total=len(entries), items=items)


def meal_distribution(
    db: Session, user: User, period: str, anchor: date | None, tz: ZoneInfo
) -> DistributionOut:
    start, end = _window(period, anchor, tz)
    entries = _load(db, user, start, end, tz)
    counts = Counter(e.meal_type.name for e in entries)
    items = [
        LabelCount(label=mt.name, count=counts.get(mt.name, 0))
        for mt in list_meal_types(db)
        if counts.get(mt.name) or mt.name != "Other"  # always show the six main meals
    ]
    return DistributionOut(period=period, start=start, end=end, total=len(entries), items=items)

def nutrient_distribution(db, user, period, anchor, tz):
    start, end = _window(period, anchor, tz)
    entries = _load(db, user, start, end, tz)
    counts = Counter(n.name for e in entries for n in e.nutrients)
    items = [LabelCount(label=n.name, count=counts.get(n.name, 0)) for n in list_nutrients(db)]
    return DistributionOut(period=period, start=start, end=end, total=len(entries), items=items)


def consumption_trends(
    db: Session, user: User, period: str, anchor: date | None, tz: ZoneInfo
) -> TrendsOut:
    start, end = _window(period, anchor, tz)
    entries = _load(db, user, start, end, tz)

    per_day: Counter[date] = Counter()
    weekday: Counter[int] = Counter()
    bucketed: dict[date, Counter[str]] = {}
    seen_categories: Counter[str] = Counter()
    weekly_buckets = period == "monthly"

    for entry in entries:
        d = local_date(entry.consumed_at, tz)
        per_day[d] += 1
        weekday[d.weekday()] += 1
        bucket = d - timedelta(days=d.weekday()) if weekly_buckets else d
        bucketed.setdefault(bucket, Counter())[entry.category.name] += 1
        seen_categories[entry.category.name] += 1

    all_days = [start + timedelta(days=i) for i in range((end - start).days + 1)]
    daily_counts = [DayCount(date=d, count=per_day.get(d, 0)) for d in all_days]

    if weekly_buckets:
        bucket_keys = sorted({d - timedelta(days=d.weekday()) for d in all_days})
    else:
        bucket_keys = all_days
    points = [
        TrendBucket(label=key.isoformat(), counts=dict(bucketed.get(key, {}))) for key in bucket_keys
    ]

    return TrendsOut(
        period=period,
        start=start,
        end=end,
        daily_counts=daily_counts,
        weekday_pattern=[LabelCount(label=WEEKDAYS[i], count=weekday.get(i, 0)) for i in range(7)],
        category_trend=CategoryTrend(
            categories=[name for name, _ in seen_categories.most_common()], points=points
        ),
    )


def most_consumed(
    db: Session,
    user: User,
    period: str,
    anchor: date | None,
    tz: ZoneInfo,
    category: str | None,
    limit: int,
) -> MostConsumedOut:
    start, end = _window(period, anchor, tz)
    entries = _load(db, user, start, end, tz)
    if category:
        entries = [e for e in entries if e.category.name.casefold() == category.casefold()]

    tally: dict[str, TopFood] = {}
    for entry in entries:  # oldest first, so later entries overwrite the display fields
        key = entry.food_name.casefold()
        stamp = as_utc(entry.consumed_at)
        current = tally.get(key)
        if current is None:
            tally[key] = TopFood(
                food_name=entry.food_name,
                category=entry.category.name,
                count=1,
                last_consumed_at=stamp,
            )
        else:
            current.count += 1
            current.food_name = entry.food_name
            current.category = entry.category.name
            current.last_consumed_at = stamp

    items = sorted(tally.values(), key=lambda f: (-f.count, f.food_name.casefold()))[:limit]
    return MostConsumedOut(period=period, start=start, end=end, items=items)
