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
| Add Food | Pick a meal, type foods (autocomplete from your history, tap recent foods), add several at once, save. Date and time default to now; change them to log the past |
| Calendar | Month view with dots on logged days; tap a day to see, add, edit or delete its entries. Future days are not treated as logs |
| Food History | Search by name; filter by category, meal and date range; see last eaten date and frequency; "Add again" |
| Analytics | Day / Week / Month: category distribution, meal distribution, daily counts, weekday pattern, category trend, top foods, top fruits and vegetables |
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
│   │   ├── deps.py            # DB session, current user, timezone, optional access key
│   │   ├── routers/           # thin HTTP layer
│   │   └── services/          # business logic (entries, categories, dashboard, history, analytics)
│   ├── alembic/               # migrations (0001 creates tables and seeds categories/meal types)
│   └── tests/                 # pytest suite
└── frontend/
    └── src/
        ├── pages/             # Dashboard, AddFood, EditEntry, Calendar, History, Analytics, Settings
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

The tests run against in-memory SQLite and cover entries (CRUD, bulk, validation, filters, pagination), data isolation between users, timezone day boundaries, the dashboard, history, analytics, categories and the optional access key.

Frontend type-check and production build: `npm run build` (runs `tsc --noEmit` then `vite build`).

## Environment variables

### Backend (`backend/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./food_diary.db` | Database connection. Neon's `postgresql://…?sslmode=require` works as-is |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `DEFAULT_TIMEZONE` | `Asia/Kolkata` | Used when a request has no `tz` parameter |
| `DEFAULT_USER_EMAIL` / `DEFAULT_USER_NAME` | `me@local` / `Me` | The single local user |
| `APP_ACCESS_KEY` | *(empty)* | If set, every API call must send `X-Access-Key`. **Set this when deployed** |
| `LOG_LEVEL` | `INFO` | Python logging level |

### Frontend (`frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API origin in production (e.g. `https://food-diary-api.onrender.com`). Leave empty in development |

## Database

- Tables: `users`, `food_categories` (system rows have `user_id` NULL), `meal_types`, `food_entries` — with foreign keys and indexes on `(user_id, consumed_at)` and `(user_id, food_name)`.
- All timestamps are timezone-aware and stored in **UTC**. The browser sends its IANA timezone (`tz`) with each request, and the server uses it to decide which entries belong to which local day. Times are displayed in your local timezone.
- Every query on entries is filtered by `user_id`, so one user's records are never returned for another.

**Neon:** create a project, copy the connection string into `DATABASE_URL`, run `alembic upgrade head`. Use the pooled or direct string; both work.

**New migration after changing models:** `alembic revision --autogenerate -m "describe change"` then `alembic upgrade head`.

## Deployment

### Backend (Render, Fly.io, Railway or any Docker host)

A `Dockerfile` is included. It runs `alembic upgrade head` on start, then serves the API on `$PORT`.

1. Create a web service from `backend/` (Docker).
2. Set `DATABASE_URL` (Neon), `CORS_ORIGINS` (your frontend URL), `APP_ACCESS_KEY`, and optionally `DEFAULT_TIMEZONE`.
3. Health check path: `/health`.

Without Docker: build command `pip install -r requirements.txt`, start command
`alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

### Frontend (Vercel, Netlify, Cloudflare Pages)

1. Root directory `frontend/`, build command `npm run build`, output directory `dist`.
2. Set `VITE_API_URL` to the backend URL **before building**.
3. Single-page-app fallbacks are included (`vercel.json`, `public/_redirects`).
4. Add the deployed frontend URL to the backend's `CORS_ORIGINS`.

## Security and no login

Authentication was intentionally left out because this is for personal use, so there is one local user and no sign-in screen.

- **Locally** this is fine.
- **If you deploy it publicly, anyone who knows the URL could read and edit your diary.** Set `APP_ACCESS_KEY` on the backend. The app then shows an "Access key required" screen once and remembers the key in your browser. It is a shared secret, not a full login system.
- Input is validated with Pydantic, queries are parameterised through SQLAlchemy, CORS is restricted to `CORS_ORIGINS`, and secrets come from environment variables.

**Adding Google login later:** the `users` table already has `google_sub`, `email`, `name` and `profile_picture`. Only `get_current_user` in `backend/app/deps.py` needs to change (read a JWT, return that user); services already take the user as an argument and filter on it.

## API overview

All under `/api/v1`. Dates are `YYYY-MM-DD`; most endpoints accept `tz` (IANA name).

- `GET /auth/me`
- `GET|POST /food-entries`, `GET|PUT|DELETE /food-entries/{id}`, `POST /food-entries/bulk`, `GET /food-entries/dates?month=YYYY-MM`
  - list filters: `start`, `end`, `category_id`, `meal_type_id`, `q`, `sort`, `order`, `page`, `page_size`
- `GET|POST /categories`, `PUT|DELETE /categories/{id}` (built-in categories are read-only), `GET /meal-types`
- `GET /dashboard/daily?date=`, `GET /dashboard/summary?days=`
- `GET /analytics/category-distribution|meal-distribution|consumption-trends|most-consumed-foods?period=daily|weekly|monthly`
- `GET /history`, `GET /history/recent-foods`

Analytics windows are rolling: day = 1 day, week = 7 days, month = 30 days, ending today.

## Notes and limits

- "Number of meals" on the dashboard counts items in the **Meals** category; "drinks and juices" counts **Juices** + **Beverages**.
- Foods are grouped case-insensitively by name in History and Analytics.
- Items saved together share one date and time, matching the "Breakfast – 8:30 AM" grouping.
- Aggregations run in Python for portability across SQLite and Postgres, which is plenty for one person's diary.
