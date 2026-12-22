from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response

from app.deps import DB, TZ, CurrentUser
from app.errors import DomainError
from app.services import entries as entries_svc
from app.services import export as svc
from app.timeutils import range_bounds

router = APIRouter(prefix="/export", tags=["export"])

FileFormat = Annotated[
    Literal["csv", "markdown", "pdf"],
    Query(alias="format", description="csv = one row per food item; markdown = AI-ready text; pdf = printable report"),
]


@router.get("")
def export_data(
    db: DB,
    user: CurrentUser,
    tz: TZ,
    file_format: FileFormat = "csv",
    start: date | None = Query(default=None, description="First date (inclusive). Empty = from the beginning"),
    end: date | None = Query(default=None, description="Last date (inclusive). Empty = up to the latest"),
):
    """Download your own entries for a date range as CSV or as a Markdown report."""
    if start and end and start > end:
        raise DomainError(400, "The start date must be on or before the end date")

    lo, hi = range_bounds(start, end, tz)
    entries = entries_svc.entries_between(db, user, lo, hi)
    if len(entries) > svc.MAX_ENTRIES:
        raise DomainError(400, f"Too many entries ({len(entries)}). Choose a shorter date range.")

    if file_format == "csv":
        body, media, ext = svc.build_csv(entries, tz), "text/csv", "csv"
    elif file_format == "pdf":
        body, media, ext = svc.build_pdf(entries, start, end, tz), "application/pdf", "pdf"
    else:
        body, media, ext = svc.build_report(entries, start, end, tz), "text/markdown", "md"

    filename = f"food-diary_{start or 'all'}_to_{end or 'latest'}.{ext}"
    return Response(
        content=body,
        media_type=media if ext == "pdf" else f"{media}; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )