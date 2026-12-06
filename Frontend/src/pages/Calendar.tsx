import { CalendarX, ChevronLeft, ChevronRight, Plus, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Timeline } from '../components/Timeline'
import { EmptyState, ErrorState, Spinner } from '../components/ui'
import { useDeleteEntry } from '../components/useDeleteEntry'
import { api } from '../lib/api'
import { formatDateLong, monthKey, parseISODate, toISODate, todayISO } from '../lib/dates'
import { useAsync } from '../lib/useAsync'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Calendar() {
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const selected = params.get('date') || today
  const [month, setMonth] = useState(() => {
    const d = parseISODate(selected)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const key = monthKey(month)

  const dates = useAsync(() => api.entryDates(key), [key])
  const day = useAsync(() => api.daily(selected), [selected])
  const { requestDelete, dialog } = useDeleteEntry(() => {
    day.reload()
    dates.reload()
  })

  const counts = useMemo(() => new Map((dates.data ?? []).map((d) => [d.date, d.count])), [dates.data])

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const lead = (first.getDay() + 6) % 7 // Monday-first grid
    const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: total }, (_, i) => toISODate(new Date(month.getFullYear(), month.getMonth(), i + 1))),
    ]
  }, [month])

  const shiftMonth = (delta: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1))
  const select = (iso: string) => setParams({ date: iso }, { replace: true })
  const goToday = () => {
    const now = new Date()
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1))
    select(today)
  }
  const isFuture = selected > today

  return (
    <div className="space-y-6">
      <section className="card">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-lg font-semibold">
            {month.toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </h1>
          <div className="flex items-center gap-1">
            <button className="btn-ghost" onClick={goToday}>
              Today
            </button>
            <button className="btn-ghost" onClick={() => shiftMonth(-1)} aria-label="Previous month">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button className="btn-ghost" onClick={() => shiftMonth(1)} aria-label="Next month">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendar">
          {cells.map((iso, i) => {
            if (!iso) return <div key={`blank-${i}`} />
            const count = counts.get(iso) ?? 0
            const future = iso > today
            const isSelected = iso === selected
            const isToday = iso === today
            return (
              <button
                key={iso}
                onClick={() => select(iso)}
                aria-label={`${formatDateLong(iso)}${count ? `, ${count} items logged` : ''}`}
                aria-pressed={isSelected}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition ${
                  isSelected
                    ? 'bg-emerald-600 font-semibold text-white'
                    : future
                      ? 'text-slate-400 hover:bg-slate-100 dark:text-slate-600 dark:hover:bg-slate-800'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                } ${isToday && !isSelected ? 'ring-2 ring-emerald-500' : ''}`}
              >
                {parseISODate(iso).getDate()}
                {count > 0 && !future && (
                  <span
                    className={`absolute bottom-1.5 h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-500'}`}
                  />
                )}
              </button>
            )
          })}
        </div>
        {dates.error && <p className="mt-3 text-sm text-red-600">Could not load logged days: {dates.error}</p>}
      </section>

      <section className="space-y-3" aria-label="Selected day">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{formatDateLong(selected)}</h2>
          {!isFuture && (
            <Link to={`/add?date=${selected}`} className="btn-secondary shrink-0">
              <Plus className="h-4 w-4" />
              Add
            </Link>
          )}
        </div>

        {day.loading && !day.data ? (
          <Spinner />
        ) : day.error || !day.data ? (
          <ErrorState message={day.error ?? 'Could not load this day'} onRetry={day.reload} />
        ) : isFuture ? (
          <div className="card">
            <EmptyState
              icon={<CalendarX className="h-6 w-6" />}
              title="This day hasn't happened yet"
              hint="You can log food once the day arrives."
            />
          </div>
        ) : day.data.timeline.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<UtensilsCrossed className="h-6 w-6" />}
              title="No entries for this day"
              hint="Forgot to log something? You can add it now."
              action={
                <Link to={`/add?date=${selected}`} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  Add food
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {day.data.counts.total} {day.data.counts.total === 1 ? 'item' : 'items'} across{' '}
              {day.data.counts.meal_types_logged} {day.data.counts.meal_types_logged === 1 ? 'meal' : 'meals'}
            </p>
            <Timeline groups={day.data.timeline} onDelete={requestDelete} />
          </>
        )}
      </section>
      {dialog}
    </div>
  )
}
