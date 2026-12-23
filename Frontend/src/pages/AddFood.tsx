import { Check, Plus, StickyNote, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { NutrientPicker } from '../components/NutrientPicker'
import { CategoryBadge, NutrientTags, PageHeader } from '../components/ui'
import { useToast } from '../components/Toast'
import { api } from '../lib/api'
import { mealTypeForNow, relativeDay, toConsumedAt, toTimeInput, todayISO } from '../lib/dates'
import { useReference } from '../lib/reference'
import type { FoodSummary } from '../lib/types'

interface Staged {
  key: number
  food_name: string
  category_id: number
  notes: string
  nutrient_ids: number[]
}

let stagedKey = 0

export default function AddFood() {
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const { categories, mealTypes, nutrients } = useReference()

  const [mealTypeId, setMealTypeId] = useState<number | null>(() =>
    params.get('meal') ? Number(params.get('meal')) : null,
  )
  const [date, setDate] = useState(() => params.get('date') || todayISO())
  const [time, setTime] = useState(() => {
    const t = params.get('time')
    return t && /^\d{2}:\d{2}$/.test(t) ? t : toTimeInput(new Date())
  })
  const [name, setName] = useState(() => params.get('food') ?? '')
  const [categoryId, setCategoryId] = useState<number | null>(() =>
    params.get('category') ? Number(params.get('category')) : null,
  )
  const [nutrientIds, setNutrientIds] = useState<number[]>(() =>
    (params.get('nutrients') ?? '').split(',').filter(Boolean).map(Number),
  )
  const [note, setNote] = useState('')
  const [showNote, setShowNote] = useState(false)
  const [focused, setFocused] = useState(false)
  const [staged, setStaged] = useState<Staged[]>([])
  const [recent, setRecent] = useState<FoodSummary[]>([])
  const [saving, setSaving] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  // Sensible defaults once reference data is available.
  useEffect(() => {
    if (mealTypeId === null && mealTypes.length) setMealTypeId(mealTypeForNow(mealTypes)?.id ?? null)
  }, [mealTypes, mealTypeId])
  useEffect(() => {
    if (categoryId === null && categories.length) setCategoryId(categories[0].id)
  }, [categories, categoryId])

  // Recently eaten foods power the quick-pick chips and the autocomplete.
  useEffect(() => {
    api.recentFoods(300).then(setRecent, () => setRecent([]))
  }, [])

  const categoryName = (id: number) => categories.find((c) => c.id === id)?.name ?? ''

  const suggestions = useMemo(() => {
    const q = name.trim().toLowerCase()
    if (!q) return []
    return recent
      .filter((f) => f.food_name.toLowerCase().includes(q) && f.food_name.toLowerCase() !== q)
      .slice(0, 6)
  }, [name, recent])

  const onNameChange = (value: string) => {
    setName(value)
    const exact = recent.find((f) => f.food_name.toLowerCase() === value.trim().toLowerCase())
    if (exact) {
      setCategoryId(exact.category.id)
      setNutrientIds((exact.nutrients ?? []).map((n) => n.id))
    }
  }

  const stage = (food_name: string, category_id: number, notes = '', nutrient_ids: number[] = []) =>
    setStaged((cur) => [...cur, { key: ++stagedKey, food_name, category_id, notes, nutrient_ids }])

  const addCurrent = (): boolean => {
    const trimmed = name.trim()
    if (!trimmed || categoryId === null) return false
    stage(trimmed, categoryId, note.trim(), nutrientIds)
    setName('')
    setNutrientIds([])
    setNote('')
    setShowNote(false)
    nameRef.current?.focus()
    return true
  }

  const pickSuggestion = (food: FoodSummary) => {
    setName(food.food_name)
    setCategoryId(food.category.id)
    setNutrientIds((food.nutrients ?? []).map((n) => n.id))
    setFocused(false)
  }

  const quickAdd = (food: FoodSummary) => {
    if (staged.some((s) => s.food_name.toLowerCase() === food.food_name.toLowerCase())) return
    stage(food.food_name, food.category.id, '', (food.nutrients ?? []).map((n) => n.id))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mealTypeId === null) return
    const items = [...staged]
    if (name.trim() && categoryId !== null) {
      items.push({
        key: 0,
        food_name: name.trim(),
        category_id: categoryId,
        notes: note.trim(),
        nutrient_ids: nutrientIds,
      })
    }
    if (!items.length) {
      toast.error('Add at least one food item first')
      nameRef.current?.focus()
      return
    }
    if (!date || !time) {
      toast.error('Choose a date and time')
      return
    }

    const consumed_at = toConsumedAt(date, time)
    setSaving(true)
    try {
      await api.createEntries(
        items.map((i) => ({
          food_name: i.food_name,
          category_id: i.category_id,
          meal_type_id: mealTypeId,
          consumed_at,
          notes: i.notes || null,
          nutrient_ids: i.nutrient_ids,
        })),
      )
      const meal = mealTypes.find((m) => m.id === mealTypeId)?.name ?? 'diary'
      toast.success(`Saved ${items.length} ${items.length === 1 ? 'item' : 'items'} to ${meal}`)
      navigate(date === todayISO() ? '/' : `/calendar?date=${date}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save entries')
      setSaving(false)
    }
  }

  const quickPicks = recent.slice(0, 12)

  return (
    <form onSubmit={submit} className="space-y-5">
      <PageHeader
        title="Add food"
        subtitle={
          params.get('time')
            ? 'Adding to an existing meal. The meal, date and time are already filled in.'
            : 'Pick a meal, add what you had, save.'
        }
      />

      <section className="card space-y-4">
        <div>
          <span className="label">Meal</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Meal type">
            {mealTypes.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={m.id === mealTypeId}
                onClick={() => setMealTypeId(m.id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  m.id === mealTypeId
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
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
      </section>

      <section className="card space-y-3">
        <span className="label">What did you have?</span>
        <div className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]">
          <div className="relative">
            <input
              ref={nameRef}
              className="input"
              placeholder="e.g. Poha"
              value={name}
              maxLength={120}
              autoFocus
              autoComplete="off"
              aria-label="Food name"
              onChange={(e) => onNameChange(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 120)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addCurrent()
                }
              }}
            />
            {focused && suggestions.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {suggestions.map((f) => (
                  <li key={f.food_name}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pickSuggestion(f)}
                    >
                      <span>{f.food_name}</span>
                      <CategoryBadge name={f.category.name} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <select
            className="input"
            aria-label="Category"
            value={categoryId ?? ''}
            onChange={(e) => setCategoryId(Number(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn-secondary px-3"
              onClick={() => setShowNote((v) => !v)}
              aria-label="Add a note"
              aria-pressed={showNote}
              title="Add a note"
            >
              <StickyNote className="h-4 w-4" />
            </button>
            <button type="button" className="btn-secondary flex-1" onClick={addCurrent} disabled={!name.trim()}>
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>
        {showNote && (
          <input
            className="input"
            placeholder="Note (optional)"
            value={note}
            maxLength={1000}
            aria-label="Note"
            onChange={(e) => setNote(e.target.value)}
          />
        )}

        <div>
          <span className="label">Nutrients (optional)</span>
          <NutrientPicker nutrients={nutrients} selected={nutrientIds} onChange={setNutrientIds} />
        </div>

        {staged.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {staged.map((item) => (
              <li key={item.key} className="flex items-center gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{item.food_name}</span>{' '}
                  <CategoryBadge name={categoryName(item.category_id)} />{' '}
                  <NutrientTags nutrients={nutrients.filter((n) => item.nutrient_ids.includes(n.id))} />
                  {item.notes && <p className="truncate text-sm text-slate-500 dark:text-slate-400">{item.notes}</p>}
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  aria-label={`Remove ${item.food_name}`}
                  onClick={() => setStaged((cur) => cur.filter((s) => s.key !== item.key))}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {quickPicks.length > 0 && (
          <div>
            <span className="label">Recent — tap to add</span>
            <div className="flex flex-wrap gap-2">
              {quickPicks.map((f) => (
                <button key={f.food_name} type="button" className="chip-button" onClick={() => quickAdd(f)}>
                  {f.food_name}
                  <span className="text-xs text-slate-400">{relativeDay(f.last_consumed_at)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <button className="btn-primary w-full py-3 text-base" type="submit" disabled={saving || mealTypeId === null}>
        <Check className="h-5 w-5" />
        {saving
          ? 'Saving…'
          : `Save${staged.length + (name.trim() ? 1 : 0) > 0 ? ` ${staged.length + (name.trim() ? 1 : 0)} ` : ' '}${
              staged.length + (name.trim() ? 1 : 0) === 1 ? 'item' : 'items'
            }`}
      </button>
    </form>
  )
}