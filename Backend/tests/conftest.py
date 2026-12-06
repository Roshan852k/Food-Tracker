import os

# Must be set before the app is imported so nothing touches a real database.
os.environ["DATABASE_URL"] = "sqlite://"

from types import SimpleNamespace  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.deps import get_current_user, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, FoodCategory, MealType, User  # noqa: E402
from app.seed import seed_reference_data  # noqa: E402


@pytest.fixture()
def session_factory():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False)
    with factory() as db:
        seed_reference_data(db)
    yield factory
    engine.dispose()


@pytest.fixture()
def client(session_factory):
    def override_db():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def ref(client):
    """Lookup helpers: category/meal-type ids by name."""
    cats = {c["name"]: c["id"] for c in client.get("/api/v1/categories").json()}
    meals = {m["name"]: m["id"] for m in client.get("/api/v1/meal-types").json()}
    return SimpleNamespace(cat=cats, meal=meals)


@pytest.fixture()
def add(client, ref):
    """Create one entry. `when` is an ISO string with offset."""

    def _add(name, category="Meals", meal="Breakfast", when="2026-12-05T08:30:00+00:00", notes=None):
        resp = client.post(
            "/api/v1/food-entries",
            json={
                "food_name": name,
                "category_id": ref.cat[category],
                "meal_type_id": ref.meal[meal],
                "consumed_at": when,
                "notes": notes,
            },
        )
        assert resp.status_code == 201, resp.text
        return resp.json()

    return _add


@pytest.fixture()
def other_user(session_factory):
    """A second user, for data-isolation tests."""
    with session_factory() as db:
        user = User(email="other@local", name="Other")
        db.add(user)
        db.commit()
        return SimpleNamespace(id=user.id)


@pytest.fixture()
def act_as(client):
    """Switch which user the API treats as current."""

    def _act_as(user):
        app.dependency_overrides[get_current_user] = lambda: user

    return _act_as
