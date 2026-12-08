import { Save, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { NutrientPicker } from '../components/NutrientPicker'
import { useToast } from '../components/Toast'
import { ErrorState, PageHeader, Spinner } from '../components/ui'
import { useDeleteEntry } from '../components/useDeleteEntry'
import { api } from '../lib/api'
import { toConsumedAt, toISODate, toTimeInput } from '../lib/dates'
import { useReference } from '../lib/reference'
import type { FoodEntry } from '../lib/types'
import { useAsync } from '../lib/useAsync'

export default function EditEntry() {
  const { id } = useParams()
  const entryId = Number(id)
  const { data, loading, error, reload } = useAsync(() => api.entry(entryId), [entryId])

  if (loading) return <Spinner />
  if (error || !data) return <ErrorState message={error ?? 'Entry not found'} onRetry={reload} />
  return <EditForm entry={data} />
}

function EditForm({ entry }: { entry: FoodEntry }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { categories, mealTypes, nutrients } = useReference()
  const when = new Date(entry.consumed_at)

  const [name, setName] = useState(entry.food_name)
  const [categoryId, setCategoryId] = useState(entry.category.id)
  const [mealTypeId, setMealTypeId] = useState(entry.meal_type.id)
  const [date, setDate] = useState(toISODate(when))
  const [time, setTime] = useState(toTimeInput(when))
  const [nutrientIds, setNutrientIds] = useState<number[]>((entry.nutrients ?? []).map((n) => n.id))
  const [notes, setNotes] = useState(entry.notes ?? '')
  const [saving, setSaving] = useState(false)

  const goBack = () => navigate(-1)
  const { requestDelete, dialog } = useDeleteEntry(goBack)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('Food name is required')
      return
    }
    setSaving(true)
    try {
      await api.updateEntry(entry.id, {
        food_name: name.trim(),
        category_id: categoryId,
        meal_type_id: mealTypeId,
        consumed_at: toConsumedAt(date, time),
        notes: notes.trim() || null,
        nutrient_ids: nutrientIds,
      })
      toast.success('Entry updated')
      goBack()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update entry')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <PageHeader title="Edit entry" />
      <section className="card space-y-4">
        <div>
          <label className="label" htmlFor="food">
            Food name
          </label>
          <input id="food" className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="category">
              Category
            </label>
            <select id="category" className="input" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="meal">
              Meal
            </label>
            <select id="meal" className="input" value={mealTypeId} onChange={(e) => setMealTypeId(Number(e.target.value))}>
              {mealTypes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="date">
              Date
            </label>
            <input id="date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="time">
              Time
            </label>
            <input id="time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
          </div>
        </div>
        <div>
          <span className="label">Nutrients (optional)</span>
          <NutrientPicker nutrients={nutrients} selected={nutrientIds} onChange={setNutrientIds} />
        </div>
        <div>
          <label className="label" htmlFor="notes">
            Notes (optional)
          </label>
          <textarea id="notes" className="input" rows={3} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button type="button" className="btn-secondary text-red-600 dark:text-red-400" onClick={() => requestDelete(entry)}>
          <Trash2 className="h-4 w-4" />
          Delete
        </button>
        <div className="flex gap-3">
          <button type="button" className="btn-secondary flex-1" onClick={goBack}>
            Cancel
          </button>
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
      {dialog}
    </form>
  )
}
