import { ChevronLeft, ChevronRight, History as HistoryIcon, Repeat, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EntryRow } from '../components/Timeline'
import { CategoryBadge, EmptyState, ErrorState, NutrientTags, PageHeader, Segmented, Spinner } from '../components/ui'
import { useDeleteEntry } from '../components/useDeleteEntry'
import { api } from '../lib/api'
import { formatDateTimeShort, relativeDay } from '../lib/dates'
import { useReference } from '../lib/reference'
import type { FoodSummary } from '../lib/types'
import { useAsync, useDebounced } from '../lib/useAsync'

type View = 'foods' | 'entries'
const PAGE_SIZE = 15

interface Filters {
  q: string
  category: number | ''
  meal: number | ''
  nutrient: number | ''
  start: string
  end: string
}
const EMPTY: Filters = { q: '', category: '', meal: '', nutrient: '', start: '', end: '' }

export default function History() {
  const navigate = useNavigate()
  const { categories, mealTypes, nutrients } = useReference()
  const [view, setView] = useState<View>('foods')
  const [filters, setFilters] = useState<Filters>(EMPTY)
  const [sort, setSort] = useState<'last_consumed' | 'times_consumed' | 'food_name'>('last_consumed')
  const [page, setPage] = useState(1)
  const q = useDebounced(filters.q)
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY)

  const update = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }))
    setPage(1)
  }

  const common = {
    q: q || undefined,
    category_id: filters.category,
    meal_type_id: filters.meal,
    nutrient_id: filters.nutrient,
    start: filters.start || undefined,
    end: filters.end || undefined,
    page,
    page_size: PAGE_SIZE,
  }
  const deps = [view, q, filters.category, filters.meal, filters.nutrient, filters.start, filters.end, page, sort]

  const foods = useAsync(
    () => (view === 'foods' ? api.history({ ...common, sort }) : Promise.resolve(null)),
    deps,
  )
  const entries = useAsync(
    () => (view === 'entries' ? api.entries({ ...common, sort: 'consumed_at', order: 'desc' }) : Promise.resolve(null)),
    deps,
  )
  const recent = useAsync(() => api.recentFoods(10), [])
  const { requestDelete, dialog } = useDeleteEntry(() => {
    entries.reload()
    recent.reload()
  })

  const reuse = (food: FoodSummary) =>
    navigate(`/add?food=${encodeURIComponent(food.food_name)}&category=${food.category.id}&nutrients=${food.nutrients.map((n) => n.id).join(',')}`)

  const active = view === 'foods' ? foods : entries
  const pageData = active.data
  const empty = !active.loading && pageData && pageData.items.length === 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Food history"
        subtitle="Search everything you've recorded and add it again in one tap."
        action={
          <Segmented
            label="View"
            value={view}
            onChange={(v) => {
              setView(v)
              setPage(1)
            }}
            options={[
              { value: 'foods', label: 'Foods' },
              { value: 'entries', label: 'Entries' },
            ]}
          />
        }
      />

      {!hasFilters && recent.data && recent.data.length > 0 && (
        <section aria-label="Recently consumed">
          <h2 className="label">Recently consumed</h2>
          <div className="flex flex-wrap gap-2">
            {recent.data.map((f) => (
              <button key={f.food_name} className="chip-button" onClick={() => reuse(f)} title="Add again">
                {f.food_name}
                <span className="text-xs text-slate-400">{relativeDay(f.last_consumed_at)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="card space-y-3" aria-label="Filters">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by food name"
            aria-label="Search by food name"
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <select
            className="input"
            aria-label="Category"
            value={filters.category}
            onChange={(e) => update({ category: e.target.value ? Number(e.target.value) : '' })}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Meal type"
            value={filters.meal}
            onChange={(e) => update({ meal: e.target.value ? Number(e.target.value) : '' })}
          >
            <option value="">All meals</option>
            {mealTypes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Nutrient"
            value={filters.nutrient}
            onChange={(e) => update({ nutrient: e.target.value ? Number(e.target.value) : '' })}
          >
            <option value="">All nutrients</option>
            {nutrients.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
          <input
            className="input"
            type="date"
            aria-label="From date"
            value={filters.start}
            max={filters.end || undefined}
            onChange={(e) => update({ start: e.target.value })}
          />
          <input
            className="input"
            type="date"
            aria-label="To date"
            value={filters.end}
            min={filters.start || undefined}
            onChange={(e) => update({ end: e.target.value })}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          {view === 'foods' ? (
            <select
              className="input !w-auto"
              aria-label="Sort by"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as typeof sort)
                setPage(1)
              }}
            >
              <option value="last_consumed">Most recent first</option>
              <option value="times_consumed">Most frequent first</option>
              <option value="food_name">A to Z</option>
            </select>
          ) : (
            <span />
          )}
          {hasFilters && (
            <button
              className="btn-ghost text-sm"
              onClick={() => {
                setFilters(EMPTY)
                setPage(1)
              }}
            >
              <X className="h-4 w-4" />
              Clear filters
            </button>
          )}
        </div>
      </section>

      {active.loading && !pageData ? (
        <Spinner />
      ) : active.error ? (
        <ErrorState message={active.error} onRetry={active.reload} />
      ) : empty ? (
        <div className="card">
          <EmptyState
            icon={<HistoryIcon className="h-6 w-6" />}
            title={hasFilters ? 'Nothing matches those filters' : 'No food recorded yet'}
            hint={hasFilters ? 'Try a different search or clear the filters.' : 'Foods you log will appear here.'}
          />
        </div>
      ) : (
        pageData && (
          <>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {pageData.total} {view === 'foods' ? (pageData.total === 1 ? 'food' : 'foods') : pageData.total === 1 ? 'entry' : 'entries'}
            </p>

            {view === 'foods' && foods.data ? (
              <ul className="card divide-y divide-slate-100 !py-0 dark:divide-slate-800">
                {foods.data.items.map((f) => (
                  <li key={f.food_name} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-medium">{f.food_name}</span>
                        <CategoryBadge name={f.category.name} />
                        <NutrientTags nutrients={f.nutrients} />
                      </div>
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        Last: {relativeDay(f.last_consumed_at)} · {f.last_meal_type.name} · {f.times_consumed}×
                      </p>
                    </div>
                    <button className="btn-secondary shrink-0" onClick={() => reuse(f)}>
                      <Repeat className="h-4 w-4" />
                      <span className="hidden sm:inline">Add again</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              entries.data && (
                <ul className="card divide-y divide-slate-100 !py-0 dark:divide-slate-800">
                  {entries.data.items.map((e) => (
                    <EntryRow
                      key={e.id}
                      entry={e}
                      onDelete={requestDelete}
                      meta={`${formatDateTimeShort(e.consumed_at)} · ${e.meal_type.name}`}
                    />
                  ))}
                </ul>
              )
            )}

            {pageData.pages > 1 && (
              <nav className="flex items-center justify-between" aria-label="Pagination">
                <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  Page {pageData.page} of {pageData.pages}
                </span>
                <button className="btn-secondary" disabled={page >= pageData.pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </>
        )
      )}
      {dialog}
    </div>
  )
}
