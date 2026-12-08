import { Check } from 'lucide-react'
import { nutrientStyle } from '../lib/colors'
import type { Nutrient } from '../lib/types'

/** Toggle chips: pick any number of nutrient groups for a food. Optional. */
export function NutrientPicker({
  nutrients,
  selected,
  onChange,
}: {
  nutrients: Nutrient[]
  selected: number[]
  onChange: (ids: number[]) => void
}) {
  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <div role="group" aria-label="Nutrient groups" className="flex flex-wrap gap-2">
      {nutrients.map((n) => {
        const on = selected.includes(n.id)
        const style = nutrientStyle(n.name)
        return (
          <button
            key={n.id}
            type="button"
            aria-pressed={on}
            title={n.description}
            onClick={() => toggle(n.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${
              on
                ? style.on
                : `border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 ${style.off}`
            }`}
          >
            {on ? <Check className="h-3.5 w-3.5" /> : <span className={`h-2 w-2 rounded-full ${style.dot}`} />}
            {n.name}
          </button>
        )
      })}
    </div>
  )
}
