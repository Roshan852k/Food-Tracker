from datetime import date, datetime, timezone

from app.timeutils import as_utc, day_bounds, get_zone, local_date, range_bounds


def test_day_bounds_in_ist():
    start, end = day_bounds(date(2026, 12, 5), get_zone("Asia/Kolkata"))
    assert start == datetime(2026, 12, 4, 18, 30, tzinfo=timezone.utc)
    assert end == datetime(2026, 12, 5, 18, 30, tzinfo=timezone.utc)


def test_range_bounds_are_inclusive_of_the_end_date():
    lo, hi = range_bounds(date(2026, 12, 1), date(2026, 12, 2), get_zone("UTC"))
    assert lo == datetime(2026, 12, 1, tzinfo=timezone.utc)
    assert hi == datetime(2026, 12, 3, tzinfo=timezone.utc)
    assert range_bounds(None, None, get_zone("UTC")) == (None, None)


def test_naive_datetimes_are_treated_as_utc():
    assert as_utc(datetime(2026, 12, 5, 8, 30)).tzinfo == timezone.utc


def test_local_date_crosses_midnight():
    stamp = datetime(2026, 12, 5, 19, 0, tzinfo=timezone.utc)
    assert local_date(stamp, get_zone("Asia/Kolkata")) == date(2026, 12, 6)
    assert local_date(stamp, get_zone("UTC")) == date(2026, 12, 5)


def test_unknown_timezone_falls_back_to_default():
    assert get_zone("Not/AZone").key == "Asia/Kolkata"
