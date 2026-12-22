import csv
import io


def get(client, **params):
    return client.get("/api/v1/export", params={"tz": "UTC", **params})


def rows(resp):
    return list(csv.DictReader(io.StringIO(resp.text)))


def seed(client, ref):
    ids = {n["name"]: n["id"] for n in client.get("/api/v1/nutrients").json()}

    def post(name, category, meal, when, tags=(), notes=None):
        resp = client.post(
            "/api/v1/food-entries",
            json={
                "food_name": name,
                "category_id": ref.cat[category],
                "meal_type_id": ref.meal[meal],
                "consumed_at": when,
                "notes": notes,
                "nutrient_ids": [ids[t] for t in tags],
            },
        )
        assert resp.status_code == 201, resp.text

    post("Poha", "Meals", "Breakfast", "2026-12-01T08:30:00+00:00", ["Carbohydrates"])
    post("Dal Rice", "Meals", "Lunch", "2026-12-01T13:00:00+00:00", ["Carbohydrates", "Proteins"], "with ghee")
    post("Banana", "Fruits", "Breakfast", "2026-12-03T08:00:00+00:00")
    post("banana", "Fruits", "Mid-Morning", "2026-12-04T11:00:00+00:00")
    post("=SUM(A1)", "Snacks", "Other", "2026-12-05T17:00:00+00:00", notes="- sneaky")


def test_csv_has_a_row_per_item_with_expected_columns(client, ref):
    seed(client, ref)
    resp = get(client)
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/csv")
    assert 'filename="food-diary_all_to_latest.csv"' in resp.headers["content-disposition"]

    data = rows(resp)
    assert len(data) == 5
    assert list(data[0].keys()) == [
        "date", "time", "weekday", "meal_type", "food_name", "category", "nutrients", "notes",
    ]
    assert data[0] == {
        "date": "2026-12-01", "time": "08:30", "weekday": "Tuesday", "meal_type": "Breakfast",
        "food_name": "Poha", "category": "Meals", "nutrients": "Carbohydrates", "notes": "",
    }
    assert data[1]["nutrients"] == "Carbohydrates; Proteins"
    assert data[1]["notes"] == "with ghee"
    assert [r["date"] for r in data] == sorted(r["date"] for r in data)  # oldest first


def test_csv_neutralises_spreadsheet_formulas(client, ref):
    seed(client, ref)
    last = rows(get(client))[-1]
    assert last["food_name"] == "'=SUM(A1)"
    assert last["notes"] == "'- sneaky"


def test_custom_date_range_is_inclusive(client, ref):
    seed(client, ref)
    data = rows(get(client, start="2026-12-03", end="2026-12-04"))
    assert [r["food_name"] for r in data] == ["Banana", "banana"]
    assert 'filename="food-diary_2026-12-03_to_2026-12-04.csv"' in get(
        client, start="2026-12-03", end="2026-12-04"
    ).headers["content-disposition"]
    assert len(rows(get(client, start="2026-12-04"))) == 2
    assert len(rows(get(client, end="2026-12-01"))) == 2


def test_times_follow_the_requested_timezone(client, ref):
    seed(client, ref)
    first = rows(client.get("/api/v1/export", params={"tz": "Asia/Kolkata"}))[0]
    assert (first["date"], first["time"]) == ("2026-12-01", "14:00")  # 08:30 UTC


def test_empty_range_gives_header_only_and_empty_report(client, ref):
    seed(client, ref)
    assert rows(get(client, start="2026-01-01", end="2026-01-31")) == []
    report = get(client, format="markdown", start="2026-01-01", end="2026-01-31").text
    assert "No entries were recorded in this period." in report


def test_markdown_report_has_context_summary_and_daily_log(client, ref):
    seed(client, ref)
    resp = get(client, format="markdown", start="2026-12-01", end="2026-12-05")
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/markdown")
    assert resp.headers["content-disposition"].endswith('.md"')
    text = resp.text

    assert "# Food diary report" in text
    assert "Period: 2026-12-01 to 2026-12-05 (5 days, timezone UTC)" in text
    assert "NO quantities" in text
    assert "- Total items recorded: 5" in text
    assert "- Days with entries: 4 of 5 (80%)" in text
    assert "- Items with at least one nutrient tag: 2 of 5 (40%)" in text
    assert "| Meals | 2 | 40% |" in text
    assert "| Carbohydrates | 2 | 40% |" in text
    assert "| banana | Fruits | 2 | 2026-12-04 |" in text  # grouped case-insensitively, latest spelling
    assert "### Days with no entries\n2026-12-02" in text
    assert "### 2026-12-01 (Tuesday)" in text
    assert "- Lunch 13:00 - Dal Rice [Meals; Carbohydrates; Proteins] (with ghee)" in text


def test_pdf_report_downloads_as_a_pdf_file(client, ref):
    seed(client, ref)
    resp = get(client, format="pdf", start="2026-12-01", end="2026-12-05")
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert resp.headers["content-disposition"].endswith('.pdf"')
    assert resp.content.startswith(b"%PDF-")
    empty = get(client, format="pdf", start="2026-01-01", end="2026-01-31")
    assert empty.status_code == 200 and empty.content.startswith(b"%PDF-")


def test_invalid_requests_are_rejected(client, ref):
    assert get(client, format="pdf").status_code == 422
    assert get(client, start="2026-12-05", end="2026-12-01").status_code == 400
    assert get(client, start="not-a-date").status_code == 422


def test_export_only_contains_the_current_users_entries(client, ref, other_user, act_as):
    seed(client, ref)
    act_as(other_user)
    assert rows(get(client)) == []
    assert "No entries were recorded" in get(client, format="markdown").text