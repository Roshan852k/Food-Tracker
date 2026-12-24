def nutrient_ids(client):
    return {n["name"]: n["id"] for n in client.get("/api/v1/nutrients").json()}


def post(client, ref, name, nutrients=(), category="Meals", when="2026-12-05T08:30:00+00:00"):
    ids = nutrient_ids(client)
    resp = client.post(
        "/api/v1/food-entries",
        json={
            "food_name": name,
            "category_id": ref.cat[category],
            "meal_type_id": ref.meal["Breakfast"],
            "consumed_at": when,
            "nutrient_ids": [ids[n] for n in nutrients],
        },
    )
    return resp


def test_nutrients_are_seeded_in_order(client):
    items = client.get("/api/v1/nutrients").json()
    assert [n["name"] for n in items] == ["Carbohydrates", "Proteins", "Fats", "Dietary Fiber", "Probiotics", "Antioxidants"]
    assert items[1]["description"] == "Muscle growth and repair"
    assert [n["display_order"] for n in items] == [1, 2, 3, 4, 5, 6]


def test_nutrient_names_are_not_categories(client):
    names = {c["name"] for c in client.get("/api/v1/categories").json()}
    assert not names & {"Carbohydrates", "Proteins", "Fats", "Dietary Fiber", "Probiotics", "Antioxidants"}


def test_entry_can_have_several_nutrients(client, ref):
    resp = post(client, ref, "Dal Rice", ["Dietary Fiber", "Carbohydrates", "Proteins"])
    assert resp.status_code == 201
    entry = resp.json()
    assert entry["category"]["name"] == "Meals"
    # returned in display order, not the order they were sent
    assert [n["name"] for n in entry["nutrients"]] == ["Carbohydrates", "Proteins", "Dietary Fiber"]
    fetched = client.get(f"/api/v1/food-entries/{entry['id']}").json()
    assert [n["name"] for n in fetched["nutrients"]] == ["Carbohydrates", "Proteins", "Dietary Fiber"]


def test_nutrients_are_optional_and_deduplicated(client, ref):
    assert post(client, ref, "Tea", category="Beverages").json()["nutrients"] == []
    ids = nutrient_ids(client)
    resp = client.post(
        "/api/v1/food-entries",
        json={
            "food_name": "Egg",
            "category_id": ref.cat["Meals"],
            "meal_type_id": ref.meal["Breakfast"],
            "consumed_at": "2026-12-05T08:30:00+00:00",
            "nutrient_ids": [ids["Proteins"], ids["Proteins"]],
        },
    )
    assert [n["name"] for n in resp.json()["nutrients"]] == ["Proteins"]


def test_unknown_nutrient_is_rejected_and_nothing_saved(client, ref):
    ids = nutrient_ids(client)
    resp = client.post(
        "/api/v1/food-entries",
        json={
            "food_name": "Mystery",
            "category_id": ref.cat["Meals"],
            "meal_type_id": ref.meal["Breakfast"],
            "consumed_at": "2026-12-05T08:30:00+00:00",
            "nutrient_ids": [ids["Fats"], 99999],
        },
    )
    assert resp.status_code == 404
    assert client.get("/api/v1/food-entries").json()["total"] == 0


def test_update_replaces_nutrients(client, ref):
    ids = nutrient_ids(client)
    entry = post(client, ref, "Paneer", ["Proteins", "Fats"]).json()
    resp = client.put(
        f"/api/v1/food-entries/{entry['id']}",
        json={
            "food_name": "Paneer",
            "category_id": ref.cat["Meals"],
            "meal_type_id": ref.meal["Breakfast"],
            "consumed_at": "2026-12-05T08:30:00+00:00",
            "nutrient_ids": [ids["Proteins"]],
        },
    )
    assert resp.status_code == 200
    assert [n["name"] for n in resp.json()["nutrients"]] == ["Proteins"]
    cleared = client.put(
        f"/api/v1/food-entries/{entry['id']}",
        json={
            "food_name": "Paneer",
            "category_id": ref.cat["Meals"],
            "meal_type_id": ref.meal["Breakfast"],
            "consumed_at": "2026-12-05T08:30:00+00:00",
            "nutrient_ids": [],
        },
    )
    assert cleared.json()["nutrients"] == []


def test_delete_entry_with_nutrients(client, ref):
    entry = post(client, ref, "Dal", ["Proteins"]).json()
    assert client.delete(f"/api/v1/food-entries/{entry['id']}").status_code == 204
    assert client.get(f"/api/v1/food-entries/{entry['id']}").status_code == 404


def test_filter_entries_and_history_by_nutrient(client, ref):
    ids = nutrient_ids(client)
    post(client, ref, "Rice", ["Carbohydrates"])
    post(client, ref, "Egg", ["Proteins"])
    post(client, ref, "Dal Rice", ["Carbohydrates", "Proteins"])
    post(client, ref, "Tea", category="Beverages")

    entries = client.get("/api/v1/food-entries", params={"nutrient_id": ids["Proteins"]}).json()
    assert sorted(e["food_name"] for e in entries["items"]) == ["Dal Rice", "Egg"]
    assert entries["total"] == 2

    history = client.get("/api/v1/history", params={"nutrient_id": ids["Carbohydrates"]}).json()
    assert sorted(f["food_name"] for f in history["items"]) == ["Dal Rice", "Rice"]


def test_history_and_recent_foods_carry_the_latest_nutrients(client, ref):
    post(client, ref, "Dal Rice", ["Carbohydrates"], when="2026-12-01T08:00:00+00:00")
    post(client, ref, "Dal Rice", ["Carbohydrates", "Proteins"], when="2026-12-03T08:00:00+00:00")
    recent = client.get("/api/v1/history/recent-foods").json()
    assert [n["name"] for n in recent[0]["nutrients"]] == ["Carbohydrates", "Proteins"]
    foods = client.get("/api/v1/history").json()["items"]
    assert foods[0]["times_consumed"] == 2
    assert [n["name"] for n in foods[0]["nutrients"]] == ["Carbohydrates", "Proteins"]


def test_dashboard_timeline_includes_nutrients(client, ref):
    post(client, ref, "Poha", ["Carbohydrates"])
    day = client.get("/api/v1/dashboard/daily", params={"date": "2026-12-05", "tz": "UTC"}).json()
    assert [n["name"] for n in day["timeline"][0]["entries"][0]["nutrients"]] == ["Carbohydrates"]


def test_nutrient_distribution(client, ref):
    post(client, ref, "Rice", ["Carbohydrates"])
    post(client, ref, "Dal Rice", ["Carbohydrates", "Proteins", "Dietary Fiber"])
    post(client, ref, "Tea", category="Beverages")
    post(client, ref, "Old", ["Fats"], when="2026-10-01T08:00:00+00:00")  # outside the window

    data = client.get(
        "/api/v1/analytics/nutrient-distribution",
        params={"period": "weekly", "date": "2026-12-05", "tz": "UTC"},
    ).json()
    assert data["total"] == 3  # all recorded items in the window, tagged or not
    assert {i["label"]: i["count"] for i in data["items"]} == {
        "Carbohydrates": 2,
        "Proteins": 1,
        "Fats": 0,
        "Dietary Fiber": 1,
        "Probiotics": 0,
        "Antioxidants": 0,
    }
    assert [i["label"] for i in data["items"]] == [
        "Carbohydrates",
        "Proteins",
        "Fats",
        "Dietary Fiber",
        "Probiotics",
        "Antioxidants",
    ]