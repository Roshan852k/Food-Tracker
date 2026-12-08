from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Table,
    Column,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from datetime import datetime
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")

def ist_now() -> datetime:
    return datetime.now(IST)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    name: Mapped[str] = mapped_column(String(255))
    profile_picture: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=ist_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=ist_now, onupdate=ist_now
    )


class FoodCategory(Base):
    """System categories have user_id NULL; custom categories belong to one user."""

    __tablename__ = "food_categories"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_food_categories_user_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(80))
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=ist_now)


class MealType(Base):
    __tablename__ = "meal_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    display_order: Mapped[int] = mapped_column(Integer)

class Nutrient(Base):
    """Nutrient group a food can be tagged with, e.g. Proteins. A label only: no amounts."""

    __tablename__ = "nutrients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True)
    description: Mapped[str] = mapped_column(String(200), default="")
    display_order: Mapped[int] = mapped_column(Integer)


entry_nutrients = Table(
    "food_entry_nutrients",
    Base.metadata,
    Column("entry_id", ForeignKey("food_entries.id", ondelete="CASCADE"), primary_key=True),
    Column("nutrient_id", ForeignKey("nutrients.id", ondelete="RESTRICT"), primary_key=True, index=True),
)


class FoodEntry(Base):
    __tablename__ = "food_entries"
    __table_args__ = (
        Index("ix_food_entries_user_consumed", "user_id", "consumed_at"),
        Index("ix_food_entries_user_food_name", "user_id", "food_name"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    food_name: Mapped[str] = mapped_column(String(120))
    category_id: Mapped[int] = mapped_column(
        ForeignKey("food_categories.id", ondelete="RESTRICT"), index=True
    )
    meal_type_id: Mapped[int] = mapped_column(
        ForeignKey("meal_types.id", ondelete="RESTRICT"), index=True
    )
    consumed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=ist_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=ist_now, onupdate=ist_now
    )

    category: Mapped[FoodCategory] = relationship(lazy="joined")
    meal_type: Mapped[MealType] = relationship(lazy="joined")
    nutrients: Mapped[list[Nutrient]] = relationship(
        secondary=entry_nutrients, order_by=Nutrient.display_order, lazy="selectin"
    )