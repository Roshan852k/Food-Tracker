import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatTime, toISODate, toTimeInput } from '../lib/dates'
import type { FoodEntry, TimelineGroup } from '../lib/types'
import { CategoryBadge, NutrientTags } from './ui'

export function EntryRow({
  entry,
  onDelete,
  meta,
}: {
  entry: FoodEntry
  onDelete: (entry: FoodEntry) => void
  /** Optional secondary text, e.g. the date and time when listing entries across days. */
  meta?: string
}) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{entry.food_name}</span>
          <CategoryBadge name={entry.category.name} />
          <NutrientTags nutrients={entry.nutrients} />
        </div>
        {(meta || entry.notes) && (
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {meta}
            {meta && entry.notes && ' · '}
            {entry.notes}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center">
        <Link to={`/edit/${entry.id}`} className="btn-ghost" aria-label={`Edit ${entry.food_name}`}>
          <Pencil className="h-4 w-4" />
        </Link>
        <button className="btn-ghost hover:text-red-600" onClick={() => onDelete(entry)} aria-label={`Delete ${entry.food_name}`}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  )
}

/** Add Food page pre-filled with this group's meal, date and time (all in IST). */
function addMoreLink(group: TimelineGroup): string {
  const at = new Date(group.first_time)
  const q = new URLSearchParams({
    meal: String(group.meal_type.id),
    date: toISODate(at),
    time: toTimeInput(at),
  })
  return `/add?${q.toString()}`
}

/** Entries grouped by meal type, each group headed by its meal name and first time. */
export function Timeline({
  groups,
  onDelete,
}: {
  groups: TimelineGroup[]
  onDelete: (entry: FoodEntry) => void
}) {
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <section key={group.meal_type.id} className="card !p-0">
          <header className="flex items-baseline justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <h3 className="font-semibold">{group.meal_type.name}</h3>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500 dark:text-slate-400">{formatTime(group.first_time)}</span>
              <Link
                to={addMoreLink(group)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
                aria-label={`Add more items to ${group.meal_type.name}`}
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </Link>
            </div>
          </header>
          <ul className="divide-y divide-slate-100 px-4 dark:divide-slate-800">
            {group.entries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} onDelete={onDelete} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}