def test_default_categories_and_meal_types_are_seeded(client):
    cats = client.get("/api/v1/categories").json()
    assert [c["name"] for c in cats] == [
        "Meals",
        "Fruits",
        "Vegetables",
        "Juices",
        "Beverages",
        "Dairy Products",
        "Snacks",
        "Sweets and Desserts",
        "Dry Fruits and Nuts",
        "Drinks and Beverages",
        "Other",
    ]
    assert all(c["is_default"] for c in cats)

    meals = client.get("/api/v1/meal-types").json()
    assert [m["name"] for m in meals] == [
        "Breakfast",
        "Mid-Morning",
        "Lunch",
        "Evening Snacks",
        "Dinner",
        "Before Bed",
        "Other",
    ]
    assert [m["display_order"] for m in meals] == list(range(1, 8))


def test_custom_category_lifecycle(client):
    created = client.post("/api/v1/categories", json={"name": "  Street   Food "})
    assert created.status_code == 201
    cat = created.json()
    assert cat["name"] == "Street Food" and cat["is_default"] is False

    assert client.post("/api/v1/categories", json={"name": "street food"}).status_code == 409
    assert client.post("/api/v1/categories", json={"name": "fruits"}).status_code == 409  # clashes with a default

    renamed = client.put(f"/api/v1/categories/{cat['id']}", json={"name": "Chaat"})
    assert renamed.status_code == 200 and renamed.json()["name"] == "Chaat"

    assert client.delete(f"/api/v1/categories/{cat['id']}").status_code == 204
    assert "Chaat" not in [c["name"] for c in client.get("/api/v1/categories").json()]


def test_default_categories_are_read_only(client, ref):
    fruits = ref.cat["Fruits"]
    assert client.put(f"/api/v1/categories/{fruits}", json={"name": "Fruit"}).status_code == 403
    assert client.delete(f"/api/v1/categories/{fruits}").status_code == 403
    assert client.delete("/api/v1/categories/99999").status_code == 404


def test_category_in_use_cannot_be_deleted(client, add, ref):
    cat = client.post("/api/v1/categories", json={"name": "Street Food"}).json()
    client.post(
        "/api/v1/food-entries",
        json={
            "food_name": "Pani Puri",
            "category_id": cat["id"],
            "meal_type_id": ref.meal["Evening Snacks"],
            "consumed_at": "2026-12-05T17:00:00+00:00",
        },
    )
    resp = client.delete(f"/api/v1/categories/{cat['id']}")
    assert resp.status_code == 409 and "1 food entries" in resp.json()["detail"]


def test_custom_categories_are_private_to_their_owner(client, other_user, act_as):
    mine = client.post("/api/v1/categories", json={"name": "Mine Only"}).json()

    act_as(other_user)
    names = [c["name"] for c in client.get("/api/v1/categories").json()]
    assert "Mine Only" not in names
    assert client.put(f"/api/v1/categories/{mine['id']}", json={"name": "Stolen"}).status_code == 404
    assert client.delete(f"/api/v1/categories/{mine['id']}").status_code == 404