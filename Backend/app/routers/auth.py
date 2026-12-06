from fastapi import APIRouter

from app.deps import CurrentUser
from app.schemas import UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser):
    """Single-user mode: always the one local user. Google OAuth/JWT can replace
    `get_current_user` in app/deps.py later without touching the rest of the API."""
    return user
