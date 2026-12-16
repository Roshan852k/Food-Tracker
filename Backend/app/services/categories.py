from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.errors import DomainError
from app.models import FoodCategory, FoodEntry, MealType, Nutrient, User


def list_categories(db: Session, user: User) -> list[FoodCategory]:
    stmt = (
        select(FoodCategory)
        .where(or_(FoodCategory.user_id.is_(None), FoodCategory.user_id == user.id))
        .order_by(FoodCategory.is_default.desc(), FoodCategory.id.asc())
    )
    rows = list(db.scalars(stmt))
    # System categories first (with "Other" last among them), then the user's own.
    rows.sort(key=lambda c: (not c.is_default, c.is_default and c.name == "Other"))
    return rows


def list_meal_types(db: Session) -> list[MealType]:
    return list(db.scalars(select(MealType).order_by(MealType.display_order)))


def list_nutrients(db: Session) -> list[Nutrient]:
    return list(db.scalars(select(Nutrient).order_by(Nutrient.display_order)))


def _name_taken(db: Session, user: User, name: str, exclude_id: int | None = None) -> bool:
    stmt = select(FoodCategory.id).where(
        or_(FoodCategory.user_id.is_(None), FoodCategory.user_id == user.id),
        func.lower(FoodCategory.name) == name.lower(),
    )
    if exclude_id is not None:
        stmt = stmt.where(FoodCategory.id != exclude_id)
    return db.scalar(stmt) is not None


def create_category(db: Session, user: User, name: str) -> FoodCategory:
    if _name_taken(db, user, name):
        raise DomainError(409, "A category with this name already exists")
    category = FoodCategory(user_id=user.id, name=name, is_default=False)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def _get_custom(db: Session, user: User, category_id: int) -> FoodCategory:
    category = db.get(FoodCategory, category_id)
    if category is None or (category.user_id is not None and category.user_id != user.id):
        raise DomainError(404, "Category not found")
    if category.user_id is None:
        raise DomainError(403, "Default categories cannot be changed")
    return category


def rename_category(db: Session, user: User, category_id: int, name: str) -> FoodCategory:
    category = _get_custom(db, user, category_id)
    if _name_taken(db, user, name, exclude_id=category.id):
        raise DomainError(409, "A category with this name already exists")
    category.name = name
    db.commit()
    db.refresh(category)
    return category


def delete_category(db: Session, user: User, category_id: int) -> None:
    category = _get_custom(db, user, category_id)
    in_use = db.scalar(
        select(func.count(FoodEntry.id)).where(
            FoodEntry.user_id == user.id, FoodEntry.category_id == category.id
        )
    )
    if in_use:
        raise DomainError(409, f"Category is used by {in_use} food entries; re-categorise them first")
    db.delete(category)
    db.commit()