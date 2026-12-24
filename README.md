# Daily Food Diary

A personal food diary: record what you ate and when, look back by day, and see simple patterns over a week or month.
It deliberately has **no calories, quantities or nutrition** — just a log of what you consumed.

- **Frontend:** React 18, TypeScript, Tailwind CSS, Recharts, Lucide icons, React Router (Vite)
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic
- **Database:** PostgreSQL (Neon compatible); SQLite works for quick local trials
- **Auth:** none — this is a single-user app (see [Security](#security-and-no-login))

## Features

| Screen | What it does |
| --- | --- |
| Dashboard | Today's counts (items, meals, fruits, vegetables, drinks & juices) and a timeline grouped by meal |
| Add Food | Pick a meal, optionally tag nutrient groups (Carbohydrates, Proteins, Fats, Dietary Fiber, Probiotics, Antioxidants), type foods (autocomplete from your history, tap recent foods), add several at once, save. Date and time default to now; change them to log the past |
| Calendar | Month view with dots on logged days; tap a day to see, add, edit or delete its entries. Future days are not treated as logs |
| Food History | Search by name; filter by category, meal and date range; filter by nutrient; see last eaten date and frequency; "Add again" |
| Export | Pick a date range (presets or custom dates) and download a CSV or an AI-ready Markdown report, or copy the report to paste into an AI chat |
| Analytics | Day / Week / Month: category distribution, meal distribution, nutrient groups, daily counts, weekday pattern, category trend, top foods, top fruits and vegetables |
| Settings | Light/dark/system theme, add / rename / delete your own categories |

Also: mobile-first layout with a bottom nav and a prominent Add button, toasts, loading / empty / error states, delete confirmations.

## Project layout

```
food-diary/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, error handlers
│   │   ├── config.py          # settings from environment variables
│   │   ├── database.py        # engine + session
│   │   ├── models.py          # SQLAlchemy models (users, food_categories, meal_types, food_entries)
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── deps.py            # DB session, current user, timezone
│   │   ├── routers/           # thin HTTP layer
│   │   └── services/          # business logic (entries, categories, dashboard, history, analytics, export)
│   ├── alembic/               # migrations (0001 creates tables and seeds categories/meal types)
│   └── tests/                 # pytest suite
└── frontend/
    └── src/
        ├── pages/             # Dashboard, AddFood, EditEntry, Calendar, History, Analytics, Export, Settings
        ├── components/        # Layout, Timeline, Toast, ConfirmDialog, ui primitives
        └── lib/               # API client, date helpers, theme, shared data
```

## Local setup

Requirements: Python 3.11+, Node 20+, and a PostgreSQL database (a free [Neon](https://neon.tech) project is fine).

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                                    # then edit DATABASE_URL
alembic upgrade head                                    # creates tables and seeds reference data
uvicorn app.main:app --reload --port 8000
```

- API: http://localhost:8000 — interactive docs (Swagger): http://localhost:8000/docs, ReDoc: `/redoc`
- Quick trial without Postgres: set `DATABASE_URL=sqlite:///./food_diary.db`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. In development Vite proxies `/api` to `http://localhost:8000`, so no extra config is needed.

### 3. Tests

```bash
cd backend
pytest
```

The tests run against in-memory SQLite and cover entries (CRUD, bulk, validation, filters, pagination), data isolation between users, timezone day boundaries, the dashboard, history, analytics, and categories.

Frontend type-check and production build: `npm run build` (runs `tsc --noEmit` then `vite build`).

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./food_diary.db` | Database connection. Neon's `postgresql://…?sslmode=require` works as-is |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `DEFAULT_TIMEZONE` | `Asia/Kolkata` | Timezone used to decide which entries belong to which day |
| `DEFAULT_USER_EMAIL` / `DEFAULT_USER_NAME` | `me@local` / `Me` | The single local user |
| `LOG_LEVEL` | `INFO` | Python logging level |

### Frontend

No environment variables. The app calls `/api/v1` on its own origin: in development Vite proxies it to `http://localhost:8000`; in production your host forwards `/api/*` to the backend (see Deployment).

### Frontend (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend URL in production, e.g. `https://food-diary-api.onrender.com`. Leave empty in development |

## Database

- Tables: `users`, `food_categories` (system rows have `user_id` NULL), `meal_types`, `nutrients`, `food_entries`, `food_entry_nutrients` (links an entry to its nutrient tags) — with foreign keys and indexes on `(user_id, consumed_at)` and `(user_id, food_name)`.
- All timestamps are timezone-aware (`timestamptz`). The app works in **IST (UTC+05:30)**: the API returns every time as IST (e.g. `2026-12-05T08:30:00+05:30`), the UI always shows IST regardless of the device's timezone, and days start and end at IST midnight. PostgreSQL keeps the exact instant internally and shows it in your session timezone; to see IST in `psql`/Neon, run `SET TIME ZONE 'Asia/Kolkata';`.
- Every query on entries is filtered by `user_id`, so one user's records are never returned for another.

**Neon:** create a project, copy the connection string into `DATABASE_URL`, run `alembic upgrade head`. Use the pooled or direct string; both work.

**Existing database?** Run `alembic upgrade head` again. Migration `0005` adds the "Drinks and Beverages" category, and `0003` creates the nutrient tables and adds the four nutrient groups. It also removes Carbohydrates/Proteins/Fats/Dietary Fiber from the categories if an earlier version or a manual INSERT added them there (categories already used by entries are kept).

**New migration after changing models:** `alembic revision --autogenerate -m "describe change"` then `alembic upgrade head`.

## Deployment

### Render

Both parts deploy on [Render](https://render.com). Deploy the **backend first** so you have its URL.

**Option A: Blueprint (one step).** The repo root has a `render.yaml`. In Render choose *New → Blueprint*, select the repo, and fill in the three values it asks for (`DATABASE_URL`, `CORS_ORIGINS`, `VITE_API_URL`). Because each URL depends on the other service, deploy once, then set `CORS_ORIGINS` and `VITE_API_URL` to the real URLs and redeploy.

**Option B: manually.**

*Backend: Web Service*
1. Root directory `backend`, runtime Docker (the included `Dockerfile` runs `alembic upgrade head`, then starts the API on `$PORT`).
2. Environment: `DATABASE_URL` (Neon connection string) and `CORS_ORIGINS` (your frontend URL, e.g. `https://food-diary-web.onrender.com`).
3. Health check path: `/health`.

Without Docker: build command `pip install -r requirements.txt`, start command `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

*Frontend: Static Site*
1. Root directory `frontend`, build command `npm install && npm run build`, publish directory `dist`.
2. Environment: `VITE_API_URL` = your backend URL, no trailing slash (e.g. `https://food-diary-api.onrender.com`). Vite reads it at **build time**, so redeploy after changing it.
3. *Redirects/Rewrites* tab: add a **Rewrite** from `/*` to `/index.html`. Without it, refreshing on `/calendar` or `/analytics` gives a 404.

## Security and no login

Authentication was intentionally left out because this is for personal use, so there is one local user and no sign-in screen.

- **Locally** this is fine.
- **If you deploy it publicly, anyone who knows the URL can read and edit your diary**, so keep the URL private (or put it behind your host's password protection) until you add login.
- Input is validated with Pydantic, queries are parameterised through SQLAlchemy, CORS is restricted to `CORS_ORIGINS`, and secrets come from environment variables.

**Adding Google login later:** the `users` table already has `google_sub`, `email`, `name` and `profile_picture`. Only `get_current_user` in `backend/app/deps.py` needs to change (read a JWT, return that user); services already take the user as an argument and filter on it.

## API overview

All under `/api/v1`. Dates are `YYYY-MM-DD` and times are IST.

- `GET /auth/me`
- `GET|POST /food-entries`, `GET|PUT|DELETE /food-entries/{id}`, `POST /food-entries/bulk`, `GET /food-entries/dates?month=YYYY-MM`
  - list filters: `start`, `end`, `category_id`, `meal_type_id`, `nutrient_id`, `q`, `sort`, `order`, `page`, `page_size`
- `GET|POST /categories`, `PUT|DELETE /categories/{id}` (built-in categories are read-only), `GET /meal-types`
- `GET /dashboard/daily?date=`, `GET /dashboard/summary?days=`
- `GET /analytics/category-distribution|meal-distribution|nutrient-distribution|consumption-trends|most-consumed-foods?period=daily|weekly|monthly`
- `GET /nutrients`
- `GET /history`, `GET /history/recent-foods`

- `GET /export?format=csv|markdown|pdf&start=YYYY-MM-DD&end=YYYY-MM-DD` — download entries for a date range (both dates optional and inclusive, up to 20,000 entries)

Analytics windows are rolling: day = 1 day, week = 7 days, month = 30 days, ending today.

## Export for AI analysis

Open **Export** in the sidebar (or the button on Analytics), choose a range, then:

- **Download PDF** — a printable report. **Copy report** gives the same report as Markdown text to paste into an AI chat. The report has an "About this data" note (no quantities or calories), summary tables (category, meal, nutrient tag, weekday, most frequent foods), days with no entries, and a day-by-day log. Paste it into any AI chat.
- **Download CSV** — one row per food: `date, time, weekday, meal_type, food_name, category, nutrients, notes`. Times are IST. Text starting with `= + - @` is prefixed with `'` so spreadsheets never run it as a formula.

Your export contains your food log, so share it only with tools you trust.

## Notes and limits

- **Nutrient groups** are optional labels on a food (a food can have several, e.g. Dal Rice: Carbohydrates + Proteins + Dietary Fiber). They are counted per item, never measured, so there are still no grams or calories.
- "Number of meals" on the dashboard counts items in the **Meals** category; "drinks and juices" counts **Juices** + **Beverages**.
- Foods are grouped case-insensitively by name in History and Analytics.
- Items saved together share one date and time, matching the "Breakfast – 8:30 AM" grouping.
- Aggregations run in Python for portability across SQLite and Postgres, which is plenty for one person's diary.