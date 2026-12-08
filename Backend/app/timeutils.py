"""Timezone helpers. Everything is stored in UTC; day boundaries are computed in the user's zone."""

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.config import settings

UTC = timezone.utc
IST = ZoneInfo("Asia/Kolkata")

def as_ist(dt: datetime) -> datetime:
    """Every timestamp leaves the API as IST (+05:30). Storage stays an absolute instant."""
    return as_utc(dt).astimezone(IST)


def get_zone(name: str | None) -> ZoneInfo:
    for candidate in (name, settings.default_timezone, "UTC"):
        if not candidate:
            continue
        try:
            return ZoneInfo(candidate)
        except (ZoneInfoNotFoundError, ValueError):
            continue
    return ZoneInfo("UTC")


def as_utc(dt: datetime) -> datetime:
    """SQLite returns naive datetimes; treat them as UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def day_bounds(day: date, tz: ZoneInfo) -> tuple[datetime, datetime]:
    """[start, end) of a local calendar day, expressed in UTC."""
    start = datetime.combine(day, time.min, tzinfo=tz)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=tz)
    return start.astimezone(UTC), end.astimezone(UTC)


def range_bounds(
    start: date | None, end: date | None, tz: ZoneInfo
) -> tuple[datetime | None, datetime | None]:
    """Inclusive local date range -> [lo, hi) in UTC. Either side may be open."""
    lo = day_bounds(start, tz)[0] if start else None
    hi = day_bounds(end, tz)[1] if end else None
    return lo, hi


def local_date(dt: datetime, tz: ZoneInfo) -> date:
    return as_utc(dt).astimezone(tz).date()


def today_local(tz: ZoneInfo) -> date:
    return datetime.now(tz).date()
