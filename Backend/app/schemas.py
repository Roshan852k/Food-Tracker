from datetime import date, datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.timeutils import as_ist


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- reference data ----------
class MealTypeOut(ORMModel):
    id: int
    name: str
    display_order: int


class CategoryOut(ORMModel):
    id: int
    name: str
    is_default: bool


class NutrientOut(ORMModel):
    id: int
    name: str
    description: str
    display_order: int


class CategoryIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)

    @field_validator("name")
    @classmethod
    def _clean(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("name must not be blank")
        return v


class UserOut(ORMModel):
    id: int
    email: str
    name: str
    profile_picture: str | None = None


# ---------- food entries ----------
class EntryBase(BaseModel):
    food_name: str = Field(min_length=1, max_length=120)
    category_id: int
    meal_type_id: int
    consumed_at: datetime
    notes: str | None = Field(default=None, max_length=1000)
    nutrient_ids: list[int] = Field(default_factory=list, max_length=10)
    
    @field_validator("nutrient_ids")
    @classmethod
    def _unique_ids(cls, v: list[int]) -> list[int]:
        return list(dict.fromkeys(v))

    @field_validator("food_name")
    @classmethod
    def _clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("food_name must not be blank")
        return v

    @field_validator("consumed_at")
    @classmethod
    def _require_tz(cls, v: datetime) -> datetime:
        if v.tzinfo is None:
            raise ValueError("consumed_at must include a timezone offset, e.g. 2026-12-05T08:30:00+05:30")
        return v.astimezone(timezone.utc)

    @field_validator("notes")
    @classmethod
    def _clean_notes(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class EntryCreate(EntryBase):
    pass


class EntryUpdate(EntryBase):
    pass


class EntryBulkCreate(BaseModel):
    items: list[EntryCreate] = Field(min_length=1, max_length=50)


class EntryOut(ORMModel):
    id: int
    food_name: str
    category: CategoryOut
    meal_type: MealTypeOut
    nutrients: list[NutrientOut] = []
    consumed_at: datetime
    notes: str | None
    created_at: datetime
    updated_at: datetime

    @field_validator("consumed_at", "created_at", "updated_at")
    @classmethod
    def _utc(cls, v: datetime) -> datetime:
        return as_ist(v)


class EntryPage(BaseModel):
    items: list[EntryOut]
    total: int
    page: int
    page_size: int
    pages: int


class DayCount(BaseModel):
    date: date
    count: int


# ---------- dashboard ----------
class DailyCounts(BaseModel):
    total: int
    meals: int
    fruits: int
    vegetables: int
    protein_rich: int = 0
    meal_types_logged: int


class TimelineGroup(BaseModel):
    meal_type: MealTypeOut
    first_time: datetime
    entries: list[EntryOut]


class DailyDashboard(BaseModel):
    date: date
    is_future: bool
    counts: DailyCounts
    timeline: list[TimelineGroup]


class Summary(BaseModel):
    range_days: int
    total_entries: int
    days_logged: int
    avg_per_day: float
    current_streak: int
    last_logged_date: date | None
    recent_days: list[DayCount]


# ---------- history ----------
class FoodSummary(BaseModel):
    food_name: str
    category: CategoryOut
    last_meal_type: MealTypeOut
    nutrients: list[NutrientOut] = []
    last_consumed_at: datetime
    times_consumed: int


class FoodPage(BaseModel):
    items: list[FoodSummary]
    total: int
    page: int
    page_size: int
    pages: int


# ---------- analytics ----------
class LabelCount(BaseModel):
    label: str
    count: int


class DistributionOut(BaseModel):
    period: str
    start: date
    end: date
    total: int
    items: list[LabelCount]


class TrendBucket(BaseModel):
    label: str
    counts: dict[str, int]


class CategoryTrend(BaseModel):
    categories: list[str]
    points: list[TrendBucket]


class TrendsOut(BaseModel):
    period: str
    start: date
    end: date
    daily_counts: list[DayCount]
    weekday_pattern: list[LabelCount]
    category_trend: CategoryTrend


class TopFood(BaseModel):
    food_name: str
    category: str
    count: int
    last_consumed_at: datetime


class MostConsumedOut(BaseModel):
    period: str
    start: date
    end: date
    items: list[TopFood]
