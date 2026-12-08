from datetime import datetime, timedelta, timezone


def daily(client, date, tz="UTC"):
    resp = client.get("/api/v1/dashboard/daily", params={"date": date, "tz": tz})
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_daily_counts_and_timeline(client, add):
    day = "2026-12-05"
    add("Dal Rice", "Meals", "Lunch", f"{day}T13:30:00+00:00")
    add("Poha", "Meals", "Breakfast", f"{day}T08:30:00+00:00")
    add("Milk", "Dairy Products", "Breakfast", f"{day}T08:35:00+00:00")
    add("Banana", "Fruits", "Breakfast", f"{day}T08:40:00+00:00")
    add("Salad", "Vegetables", "Lunch", f"{day}T13:35:00+00:00")
    add("Orange Juice", "Juices", "Evening Snacks", f"{day}T16:30:00+00:00")
    add("Tea", "Beverages", "Evening Snacks", f"{day}T16:40:00+00:00")

    data = daily(client, day)
    assert data["counts"] == {
        "total": 7,
        "meals": 2,
        "fruits": 1,
        "vegetables": 1,
        "drinks": 2,
        "meal_types_logged": 3,
    }
    assert [g["meal_type"]["name"] for g in data["timeline"]] == ["Breakfast", "Lunch", "Evening Snacks"]
    assert [e["food_name"] for e in data["timeline"][0]["entries"]] == ["Poha", "Milk", "Banana"]
    assert data["is_future"] is False


def test_days_follow_the_users_timezone(client, add):
    # 23:30 on 5 Dec in IST is 18:00 UTC; 00:30 on 6 Dec in IST is 19:00 UTC on the 5th.
    add("Late Dinner", "Meals", "Dinner", "2026-12-05T23:30:00+05:30")
    add("Midnight Snack", "Snacks", "Before Bed", "2026-12-06T00:30:00+05:30")

    ist = "Asia/Kolkata"
    assert [e["food_name"] for g in daily(client, "2026-12-05", ist)["timeline"] for e in g["entries"]] == ["Late Dinner"]
    assert [e["food_name"] for g in daily(client, "2026-12-06", ist)["timeline"] for e in g["entries"]] == ["Midnight Snack"]
    # In UTC both fall on the 5th.
    assert daily(client, "2026-12-05", "UTC")["counts"]["total"] == 2


def test_future_dates_are_flagged_and_empty(client):
    future = (datetime.now(timezone.utc) + timedelta(days=3)).date().isoformat()
    data = daily(client, future)
    assert data["is_future"] is True
    assert data["counts"]["total"] == 0 and data["timeline"] == []


def test_summary_streak_and_averages(client, add):
    today = datetime.now(timezone.utc).date()
    for offset, n in [(0, 2), (1, 1), (2, 3), (4, 1)]:  # gap on day 3
        for i in range(n):
            when = datetime.combine(today - timedelta(days=offset), datetime.min.time(), timezone.utc)
            add(f"Item {offset}-{i}", "Snacks", "Other", (when + timedelta(hours=9, minutes=i)).isoformat())

    data = client.get("/api/v1/dashboard/summary", params={"days": 7, "tz": "UTC"}).json()
    assert data["total_entries"] == 7
    assert data["days_logged"] == 4
    assert data["current_streak"] == 3
    assert data["avg_per_day"] == 1.0
    assert len(data["recent_days"]) == 7
    assert data["last_logged_date"] == today.isoformat()


def test_protein_rich_counts_items_tagged_with_proteins(client, ref):
    nutrients = {n["name"]: n["id"] for n in client.get("/api/v1/nutrients").json()}
    when = "2026-12-05T08:30:00+00:00"

    def post(name, tags):
        resp = client.post(
            "/api/v1/food-entries",
            json={
                "food_name": name,
                "category_id": ref.cat["Meals"],
                "meal_type_id": ref.meal["Lunch"],
                "consumed_at": when,
                "nutrient_ids": [nutrients[t] for t in tags],
            },
        )
        assert resp.status_code == 201

    post("Dal", ["Proteins", "Carbohydrates"])
    post("Egg", ["Proteins"])
    post("Rice", ["Carbohydrates"])
    post("Salad", [])

    counts = daily(client, "2026-12-05")["counts"]
    assert counts["total"] == 4
    assert counts["protein_rich"] == 2