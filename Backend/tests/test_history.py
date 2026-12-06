def seed(add):
    add("Banana", "Fruits", "Breakfast", "2026-12-01T08:00:00+00:00")
    add("banana", "Fruits", "Mid-Morning", "2026-12-03T11:00:00+00:00")
    add("Poha", "Meals", "Breakfast", "2026-12-02T08:30:00+00:00")
    add("Apple", "Fruits", "Lunch", "2026-12-04T13:00:00+00:00")
    add("Banana", "Fruits", "Dinner", "2026-12-05T20:00:00+00:00")


def test_history_groups_foods_case_insensitively(client, add):
    seed(add)
    data = client.get("/api/v1/history").json()
    assert data["total"] == 3
    banana = next(f for f in data["items"] if f["food_name"].lower() == "banana")
    assert banana["times_consumed"] == 3
    assert banana["last_consumed_at"].startswith("2026-12-05T20:00:00")
    assert banana["last_meal_type"]["name"] == "Dinner"
    # default sort: most recently consumed first
    assert [f["food_name"] for f in data["items"]] == ["Banana", "Apple", "Poha"]


def test_history_sorting_filters_and_paging(client, add, ref):
    seed(add)
    by_count = client.get("/api/v1/history", params={"sort": "times_consumed"}).json()["items"]
    assert by_count[0]["times_consumed"] == 3
    by_name = client.get("/api/v1/history", params={"sort": "food_name"}).json()["items"]
    assert [f["food_name"] for f in by_name] == ["Apple", "Banana", "Poha"]

    meals_only = client.get("/api/v1/history", params={"category_id": ref.cat["Meals"]}).json()
    assert [f["food_name"] for f in meals_only["items"]] == ["Poha"]

    windowed = client.get("/api/v1/history", params={"start": "2026-12-04", "end": "2026-12-05", "tz": "UTC"}).json()
    assert {f["food_name"] for f in windowed["items"]} == {"Apple", "Banana"}
    assert windowed["items"][0]["times_consumed"] == 1  # only entries inside the window count

    paged = client.get("/api/v1/history", params={"page_size": 2, "page": 2}).json()
    assert paged["pages"] == 2 and len(paged["items"]) == 1

    assert client.get("/api/v1/history", params={"q": "pho"}).json()["total"] == 1


def test_recent_foods(client, add):
    seed(add)
    recent = client.get("/api/v1/history/recent-foods", params={"limit": 2}).json()
    assert [f["food_name"] for f in recent] == ["Banana", "Apple"]
    assert recent[0]["category"]["name"] == "Fruits"

    searched = client.get("/api/v1/history/recent-foods", params={"q": "po"}).json()
    assert [f["food_name"] for f in searched] == ["Poha"]
