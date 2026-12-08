from fastapi import APIRouter, Response, status

from app.deps import DB, CurrentUser
from app.schemas import CategoryIn, CategoryOut, MealTypeOut, NutrientOut
from app.services import categories as svc

router = APIRouter(tags=["reference data"])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: DB, user: CurrentUser):
    return svc.list_categories(db, user)


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(body: CategoryIn, db: DB, user: CurrentUser):
    return svc.create_category(db, user, body.name)


@router.put("/categories/{category_id}", response_model=CategoryOut)
def rename_category(category_id: int, body: CategoryIn, db: DB, user: CurrentUser):
    return svc.rename_category(db, user, category_id, body.name)


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category_id: int, db: DB, user: CurrentUser):
    svc.delete_category(db, user, category_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/meal-types", response_model=list[MealTypeOut])
def list_meal_types(db: DB, user: CurrentUser):
    return svc.list_meal_types(db)


@router.get("/nutrients", response_model=list[NutrientOut])
def list_nutrients(db: DB, user: CurrentUser):
    return svc.list_nutrients(db)