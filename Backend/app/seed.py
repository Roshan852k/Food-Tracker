from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants import DEFAULT_CATEGORIES, MEAL_TYPES
from app.models import FoodCategory, Nutrient, MealType


def seed_reference_data(db: Session) -> None:
    """Idempotently insert meal types and system categories."""
    existing_meals = set(db.scalars(select(MealType.name)))
    for order, name in enumerate(MEAL_TYPES, start=1):
        if name not in existing_meals:
            db.add(MealType(name=name, display_order=order))

    existing_cats = set(
        db.scalars(select(FoodCategory.name).where(FoodCategory.user_id.is_(None)))
    )
    for name in DEFAULT_CATEGORIES:
        if name not in existing_cats:
            db.add(FoodCategory(name=name, user_id=None, is_default=True))

    existing_nutrients = set(db.scalars(select(Nutrient.name)))
    for order, (name, description) in enumerate(NUTRIENTS, start=1):
        if name not in existing_nutrients:
            db.add(Nutrient(name=name, description=description, display_order=order))
    db.commit()
