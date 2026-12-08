import { Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatTime } from '../lib/dates'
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
            <span className="text-sm text-slate-500 dark:text-slate-400">{formatTime(group.first_time)}</span>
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
