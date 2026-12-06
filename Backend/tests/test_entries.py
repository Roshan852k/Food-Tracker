def test_create_and_fetch_entry(client, add, ref):
    created = add("Poha", "Meals", "Breakfast", notes="  with peanuts  ")
    assert created["food_name"] == "Poha"
    assert created["category"]["name"] == "Meals"
    assert created["meal_type"]["name"] == "Breakfast"
    assert created["notes"] == "with peanuts"
    assert created["consumed_at"].startswith("2026-12-05T08:30:00")

    fetched = client.get(f"/api/v1/food-entries/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == created["id"]


def test_food_name_whitespace_is_normalised(add):
    assert add("  Dal    Rice ")["food_name"] == "Dal Rice"


def test_bulk_create_adds_all_items(client, ref):
    when = "2026-12-05T08:30:00+05:30"
    items = [
        {"food_name": n, "category_id": ref.cat[c], "meal_type_id": ref.meal["Breakfast"], "consumed_at": when}
        for n, c in [("Poha", "Meals"), ("Milk", "Dairy Products"), ("Banana", "Fruits")]
    ]
    resp = client.post("/api/v1/food-entries/bulk", json={"items": items})
    assert resp.status_code == 201
    assert [e["food_name"] for e in resp.json()] == ["Poha", "Milk", "Banana"]
    # 08:30 IST is 03:00 UTC: stored in UTC.
    assert resp.json()[0]["consumed_at"].startswith("2026-12-05T03:00:00")
    assert client.get("/api/v1/food-entries").json()["total"] == 3


def test_bulk_create_is_all_or_nothing(client, ref):
    when = "2026-12-05T08:30:00+00:00"
    items = [
        {"food_name": "Poha", "category_id": ref.cat["Meals"], "meal_type_id": ref.meal["Breakfast"], "consumed_at": when},
        {"food_name": "Ghost", "category_id": 99999, "meal_type_id": ref.meal["Breakfast"], "consumed_at": when},
    ]
    assert client.post("/api/v1/food-entries/bulk", json={"items": items}).status_code == 404
    assert client.get("/api/v1/food-entries").json()["total"] == 0


def test_validation_rejects_bad_input(client, ref):
    base = {
        "food_name": "Apple",
        "category_id": ref.cat["Fruits"],
        "meal_type_id": ref.meal["Lunch"],
        "consumed_at": "2026-12-05T10:00:00+00:00",
    }
    post = lambda **over: client.post("/api/v1/food-entries", json={**base, **over})  # noqa: E731

    assert post(food_name="   ").status_code == 422
    assert post(consumed_at="2026-12-05T10:00:00").status_code == 422  # no timezone offset
    assert post(food_name="x" * 121).status_code == 422
    assert post(category_id=99999).status_code == 404
    assert post(meal_type_id=99999).status_code == 404


def test_update_and_delete(client, add, ref):
    entry = add("Apple", "Fruits", "Lunch")
    resp = client.put(
        f"/api/v1/food-entries/{entry['id']}",
        json={
            "food_name": "Green Apple",
            "category_id": ref.cat["Fruits"],
            "meal_type_id": ref.meal["Mid-Morning"],
            "consumed_at": "2026-12-05T11:00:00+00:00",
            "notes": None,
        },
    )
    assert resp.status_code == 200
    assert resp.json()["food_name"] == "Green Apple"
    assert resp.json()["meal_type"]["name"] == "Mid-Morning"

    assert client.delete(f"/api/v1/food-entries/{entry['id']}").status_code == 204
    assert client.get(f"/api/v1/food-entries/{entry['id']}").status_code == 404


def test_list_filters_search_sort_and_pagination(client, add, ref):
    add("Poha", "Meals", "Breakfast", "2026-12-01T08:00:00+00:00")
    add("Banana", "Fruits", "Breakfast", "2026-12-02T08:00:00+00:00")
    add("Apple", "Fruits", "Lunch", "2026-12-03T13:00:00+00:00")
    add("Orange Juice", "Juices", "Dinner", "2026-12-04T20:00:00+00:00")

    get = lambda **p: client.get("/api/v1/food-entries", params={"tz": "UTC", **p}).json()  # noqa: E731

    assert [e["food_name"] for e in get(category_id=ref.cat["Fruits"])["items"]] == ["Apple", "Banana"]
    assert get(meal_type_id=ref.meal["Breakfast"])["total"] == 2
    assert [e["food_name"] for e in get(q="juice")["items"]] == ["Orange Juice"]
    assert get(start="2026-12-02", end="2026-12-03")["total"] == 2
    assert [e["food_name"] for e in get(sort="food_name", order="asc")["items"]][0] == "Apple"

    page = get(page_size=3, page=2)
    assert page["total"] == 4 and page["pages"] == 2 and len(page["items"]) == 1


def test_search_treats_wildcards_literally(client, add):
    add("100% Juice")
    add("Plain Rice")
    found = client.get("/api/v1/food-entries", params={"q": "%"}).json()
    assert [e["food_name"] for e in found["items"]] == ["100% Juice"]


def test_logged_dates_for_calendar(client, add):
    add("Poha", when="2026-12-05T08:00:00+00:00")
    add("Milk", when="2026-12-05T09:00:00+00:00")
    add("Apple", when="2026-12-09T09:00:00+00:00")
    add("Old", when="2026-11-30T09:00:00+00:00")
    resp = client.get("/api/v1/food-entries/dates", params={"month": "2026-12", "tz": "UTC"})
    assert resp.json() == [{"date": "2026-12-05", "count": 2}, {"date": "2026-12-09", "count": 1}]
    assert client.get("/api/v1/food-entries/dates", params={"month": "2026-13"}).status_code == 422


def test_entries_are_isolated_between_users(client, add, other_user, act_as):
    mine = add("Secret Snack", "Snacks", "Other")

    act_as(other_user)
    assert client.get("/api/v1/food-entries").json()["total"] == 0
    assert client.get(f"/api/v1/food-entries/{mine['id']}").status_code == 404
    assert client.delete(f"/api/v1/food-entries/{mine['id']}").status_code == 404
    assert client.get("/api/v1/history/recent-foods").json() == []
    assert client.get("/api/v1/dashboard/daily", params={"date": "2026-12-05", "tz": "UTC"}).json()["counts"]["total"] == 0
    update = client.put(
        f"/api/v1/food-entries/{mine['id']}",
        json={
            "food_name": "Hijacked",
            "category_id": mine["category"]["id"],
            "meal_type_id": mine["meal_type"]["id"],
            "consumed_at": "2026-12-05T08:30:00+00:00",
        },
    )
    assert update.status_code == 404
