import { Apple, Carrot, Dumbbell , Flame, Plus, Salad, UtensilsCrossed } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Timeline } from '../components/Timeline'
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui'
import { useDeleteEntry } from '../components/useDeleteEntry'
import { api } from '../lib/api'
import { formatDateLong, todayISO } from '../lib/dates'
import { useAsync } from '../lib/useAsync'

function Stat({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className="card flex items-center gap-3 !p-3.5">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>{icon}</div>
      <div>
        <div className="text-2xl font-semibold leading-none">{value}</div>
        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label}</div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const today = todayISO()
  const daily = useAsync(() => api.daily(today), [today])
  const summary = useAsync(() => api.summary(7), [])
  const { requestDelete, dialog } = useDeleteEntry(() => {
    daily.reload()
    summary.reload()
  })

  const addButton = (
    <Link to="/add" className="btn-primary hidden md:inline-flex">
      <Plus className="h-4 w-4" />
      Add food
    </Link>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Today" subtitle={formatDateLong(today)} action={addButton} />

      {daily.loading && !daily.data ? (
        <Spinner />
      ) : daily.error || !daily.data ? (
        <ErrorState message={daily.error ?? 'Could not load today'} onRetry={daily.reload} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Stat
              icon={<UtensilsCrossed className="h-5 w-5" />}
              label="Items today"
              value={daily.data.counts.total}
              tone="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
            />
            <Stat
              icon={<Salad className="h-5 w-5" />}
              label="Meals"
              value={daily.data.counts.meals}
              tone="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
            />
            <Stat
              icon={<Apple className="h-5 w-5" />}
              label="Fruits"
              value={daily.data.counts.fruits}
              tone="bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
            />
            <Stat
              icon={<Carrot className="h-5 w-5" />}
              label="Vegetables"
              value={daily.data.counts.vegetables}
              tone="bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
            />
            <Stat
              icon={<Dumbbell  className="h-5 w-5" />}
              label="Protein-rich"
              value={daily.data.counts.protein_rich ?? 0}
              tone="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
            />
          </div>

          {summary.data && summary.data.current_streak > 0 && (
            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <Flame className="h-4 w-4 text-orange-500" />
              {summary.data.current_streak}-day logging streak · {summary.data.days_logged} of the last 7 days logged
            </div>
          )}

          <section aria-label="Today's food timeline" className="space-y-3">
            <h2 className="text-lg font-semibold">Today's timeline</h2>
            {daily.data.timeline.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={<UtensilsCrossed className="h-6 w-6" />}
                  title="Nothing logged yet today"
                  hint="Add what you've eaten and it will show up here."
                  action={
                    <Link to="/add" className="btn-primary">
                      <Plus className="h-4 w-4" />
                      Add food
                    </Link>
                  }
                />
              </div>
            ) : (
              <Timeline groups={daily.data.timeline} onDelete={requestDelete} />
            )}
          </section>
        </>
      )}
      {dialog}
    </div>
  )
}
