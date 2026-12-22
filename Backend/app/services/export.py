"""Export the diary as CSV or as a Markdown report that is easy to paste into an AI chat.

Counts only: there are no quantities, calories or nutrition amounts anywhere in this data.
"""

import csv
import io
from collections import Counter
from datetime import date, timedelta
from typing import TYPE_CHECKING
from zoneinfo import ZoneInfo

from app.timeutils import as_utc, today_local

if TYPE_CHECKING:
    from app.models import FoodEntry

MAX_ENTRIES = 20000

CSV_COLUMNS = ["date", "time", "weekday", "meal_type", "food_name", "category", "nutrients", "notes"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _local(entry: "FoodEntry", tz: ZoneInfo):
    return as_utc(entry.consumed_at).astimezone(tz)


def _csv_safe(text: str | None) -> str:
    """One line of text that a spreadsheet will not treat as a formula."""
    if not text:
        return ""
    text = " ".join(text.split())
    if text and text[0] in "=+-@":
        return "'" + text
    return text


def _cell(text: str) -> str:
    """Escape a value for a Markdown table cell."""
    return text.replace("|", "\\|").replace("\n", " ")


def build_csv(entries: list["FoodEntry"], tz: ZoneInfo) -> str:
    """One row per food item, in the order given (oldest first)."""
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(CSV_COLUMNS)
    for e in entries:
        local = _local(e, tz)
        writer.writerow(
            [
                local.date().isoformat(),
                local.strftime("%H:%M"),
                WEEKDAYS[local.weekday()],
                e.meal_type.name,
                _csv_safe(e.food_name),
                e.category.name,
                "; ".join(n.name for n in e.nutrients),
                _csv_safe(e.notes),
            ]
        )
    return out.getvalue()


def _table(headers: list[str], rows: list[list[str]]) -> list[str]:
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    lines += ["| " + " | ".join(_cell(str(c)) for c in row) + " |" for row in rows]
    return lines


def build_report(
    entries: list["FoodEntry"], start: date | None, end: date | None, tz: ZoneInfo
) -> str:
    """A self-explaining Markdown report: context, summary tables, then a day-by-day log."""
    locals_ = [(e, _local(e, tz)) for e in entries]
    today = today_local(tz)

    first = start or (locals_[0][1].date() if locals_ else today)
    last = end or (locals_[-1][1].date() if locals_ else today)
    # Days that have not happened yet cannot be "missed".
    counted_last = min(last, today)
    span_days = max(0, (counted_last - first).days + 1)

    per_day: Counter[date] = Counter(l.date() for _, l in locals_)
    by_category = Counter(e.category.name for e, _ in locals_)
    by_meal = Counter(e.meal_type.name for e, _ in locals_)
    by_nutrient = Counter(n.name for e, _ in locals_ for n in e.nutrients)
    by_weekday = Counter(l.weekday() for _, l in locals_)
    tagged = sum(1 for e, _ in locals_ if e.nutrients)
    days_logged = len(per_day)
    total = len(locals_)

    # Foods are grouped case-insensitively; the most recent spelling and category win.
    foods: dict[str, dict] = {}
    for e, l in locals_:
        item = foods.setdefault(e.food_name.casefold(), {"name": e.food_name, "count": 0})
        item["count"] += 1
        item["name"] = e.food_name
        item["category"] = e.category.name
        item["last"] = l.date().isoformat()
    top_foods = sorted(foods.values(), key=lambda f: (-f["count"], f["name"].casefold()))[:15]

    meal_order = {}
    for e, _ in locals_:
        meal_order[e.meal_type.name] = e.meal_type.display_order

    pct = lambda n, d: f"{round(100 * n / d)}%" if d else "0%"  # noqa: E731

    lines = [
        "# Food diary report",
        "",
        f"Period: {first.isoformat()} to {last.isoformat()} ({span_days} days, timezone {tz.key})",
        "",
        "## About this data",
        "- Each entry is one food item the person recorded eating, with the date, time and meal.",
        "- There are NO quantities, portions, weights or calories. Do not assume amounts. "
        "Only how often and when foods were eaten can be analysed.",
        '- "Category" is the kind of food. "Nutrient tags" (Carbohydrates, Proteins, Fats, Dietary Fiber, '
        "Probiotics) are optional labels the person added by hand, so an untagged food does not mean it "
        "lacks that nutrient.",
        "- A day with no entries may mean nothing was logged rather than nothing eaten.",
        "",
        "## Summary",
        f"- Total items recorded: {total}",
        f"- Days with entries: {days_logged} of {span_days} ({pct(days_logged, span_days)})",
        f"- Average items per day with entries: {round(total / days_logged, 1) if days_logged else 0}",
        f"- Items with at least one nutrient tag: {tagged} of {total} ({pct(tagged, total)})",
        "",
    ]

    if total == 0:
        lines += ["No entries were recorded in this period.", ""]
        return "\n".join(lines)

    lines += ["### Items by category"]
    lines += _table(
        ["Category", "Items", "Share"],
        [[name, n, pct(n, total)] for name, n in by_category.most_common()],
    )
    lines += ["", "### Items by meal"]
    lines += _table(
        ["Meal", "Items", "Share"],
        [
            [name, n, pct(n, total)]
            for name, n in sorted(by_meal.items(), key=lambda kv: meal_order.get(kv[0], 99))
        ],
    )
    lines += ["", f"### Items by nutrient tag (an item can have several; {tagged} of {total} items are tagged)"]
    lines += _table(
        ["Nutrient", "Tagged items", "Share of all items"],
        [[name, n, pct(n, total)] for name, n in by_nutrient.most_common()] or [["(none tagged)", 0, "0%"]],
    )
    lines += ["", "### Items by weekday"]
    lines += _table(
        ["Weekday", "Items"], [[WEEKDAYS[i], by_weekday.get(i, 0)] for i in range(7)]
    )
    lines += ["", "### Most frequent foods"]
    lines += _table(
        ["Food", "Category", "Times", "Last eaten"],
        [[f["name"], f["category"], f["count"], f["last"]] for f in top_foods],
    )

    missing: list[str] = []
    cursor = first
    while cursor <= counted_last:
        if cursor not in per_day:
            missing.append(cursor.isoformat())
        cursor += timedelta(days=1)
    if missing:
        shown = ", ".join(missing) if len(missing) <= 60 else f"{len(missing)} days (list omitted)"
        lines += ["", "### Days with no entries", shown]

    lines += ["", "## Daily log", "Format: `meal time - food [category; nutrient tags] (note)`", ""]
    current: date | None = None
    for e, l in locals_:
        day = l.date()
        if day != current:
            current = day
            lines += ["", f"### {day.isoformat()} ({WEEKDAYS[day.weekday()]})"]
        tags = "; ".join([e.category.name] + [n.name for n in e.nutrients])
        note = f" ({' '.join(e.notes.split())})" if e.notes else ""
        lines.append(f"- {e.meal_type.name} {l.strftime('%H:%M')} - {e.food_name} [{tags}]{note}")

    lines.append("")
    return "\n".join(lines)