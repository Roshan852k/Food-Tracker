DAY = "2026-12-05"


def params(period="weekly", **extra):
    return {"period": period, "date": DAY, "tz": "UTC", **extra}


def seed(add):
    add("Poha", "Meals", "Breakfast", "2026-12-05T08:00:00+00:00")
    add("Banana", "Fruits", "Breakfast", "2026-12-05T08:10:00+00:00")
    add("Banana", "Fruits", "Mid-Morning", "2026-12-04T11:00:00+00:00")
    add("Apple", "Fruits", "Lunch", "2026-12-03T13:00:00+00:00")
    add("Salad", "Vegetables", "Lunch", "2026-12-03T13:10:00+00:00")
    add("Old Item", "Snacks", "Dinner", "2026-11-01T20:00:00+00:00")  # outside weekly window


def test_category_distribution_respects_period(client, add):
    seed(add)
    weekly = client.get("/api/v1/analytics/category-distribution", params=params("weekly")).json()
    assert weekly["total"] == 5
    assert {i["label"]: i["count"] for i in weekly["items"]} == {"Fruits": 3, "Meals": 1, "Vegetables": 1}
    assert weekly["items"][0]["label"] == "Fruits"  # most frequent first
    assert weekly["start"] == "2026-11-29" and weekly["end"] == DAY

    daily = client.get("/api/v1/analytics/category-distribution", params=params("daily")).json()
    assert daily["total"] == 2

    monthly = client.get("/api/v1/analytics/category-distribution", params=params("monthly")).json()
    assert monthly["total"] == 5  # 1 Nov is more than 30 days before 5 Dec


def test_meal_distribution_lists_main_meals_even_when_zero(client, add):
    seed(add)
    items = client.get("/api/v1/analytics/meal-distribution", params=params("weekly")).json()["items"]
    counts = {i["label"]: i["count"] for i in items}
    assert counts == {
        "Breakfast": 2,
        "Mid-Morning": 1,
        "Lunch": 2,
        "Evening Snacks": 0,
        "Dinner": 0,
        "Before Bed": 0,
    }
    assert [i["label"] for i in items][0] == "Breakfast"


def test_consumption_trends(client, add):
    seed(add)
    data = client.get("/api/v1/analytics/consumption-trends", params=params("weekly")).json()
    assert len(data["daily_counts"]) == 7
    by_day = {d["date"]: d["count"] for d in data["daily_counts"]}
    assert by_day["2026-12-05"] == 2 and by_day["2026-12-04"] == 1 and by_day["2026-12-03"] == 2
    assert by_day["2026-12-01"] == 0  # zero-filled

    weekday = {w["label"]: w["count"] for w in data["weekday_pattern"]}
    assert [w["label"] for w in data["weekday_pattern"]] == ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    assert weekday["Sat"] == 2 and weekday["Fri"] == 1 and weekday["Thu"] == 2  # 5, 4, 3 Dec 2026

    trend = data["category_trend"]
    assert set(trend["categories"]) == {"Fruits", "Meals", "Vegetables"}
    assert len(trend["points"]) == 7
    last = next(p for p in trend["points"] if p["label"] == "2026-12-05")
    assert last["counts"] == {"Meals": 1, "Fruits": 1}


def test_monthly_trend_is_bucketed_by_week(client, add):
    seed(add)
    trend = client.get("/api/v1/analytics/consumption-trends", params=params("monthly")).json()["category_trend"]
    labels = [p["label"] for p in trend["points"]]
    assert len(labels) <= 6 and labels == sorted(labels)
    assert sum(sum(p["counts"].values()) for p in trend["points"]) == 5


def test_most_consumed_foods_with_category_filter(client, add):
    seed(add)
    top = client.get("/api/v1/analytics/most-consumed-foods", params=params("weekly")).json()["items"]
    assert top[0]["food_name"] == "Banana" and top[0]["count"] == 2
    assert top[0]["last_consumed_at"].startswith("2026-12-05T08:10:00")

    fruits = client.get("/api/v1/analytics/most-consumed-foods", params=params("weekly", category="fruits")).json()["items"]
    assert [f["food_name"] for f in fruits] == ["Banana", "Apple"]

    veg = client.get("/api/v1/analytics/most-consumed-foods", params=params("weekly", category="Vegetables", limit=1)).json()["items"]
    assert [f["food_name"] for f in veg] == ["Salad"]


def test_invalid_period_is_rejected(client):
    assert client.get("/api/v1/analytics/category-distribution", params={"period": "yearly"}).status_code == 422
