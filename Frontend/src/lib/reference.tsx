import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from './api'
import type { Category, MealType } from './types'

interface ReferenceValue {
  categories: Category[]
  mealTypes: MealType[]
  loading: boolean
  error: string | null
  reload: () => void
}

const ReferenceContext = createContext<ReferenceValue | null>(null)

/** Categories and meal types are needed on almost every screen, so load them once. */
export function ReferenceProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [mealTypes, setMealTypes] = useState<MealType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([api.categories(), api.mealTypes()]).then(
      ([cats, meals]) => {
        if (cancelled) return
        setCategories(cats)
        setMealTypes(meals)
        setError(null)
        setLoading(false)
      },
      (err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load data')
        setLoading(false)
      },
    )
    return () => {
      cancelled = true
    }
  }, [tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const value = useMemo(
    () => ({ categories, mealTypes, loading, error, reload }),
    [categories, mealTypes, loading, error, reload],
  )
  return <ReferenceContext.Provider value={value}>{children}</ReferenceContext.Provider>
}

export function useReference(): ReferenceValue {
  const ctx = useContext(ReferenceContext)
  if (!ctx) throw new Error('useReference must be used inside ReferenceProvider')
  return ctx
}
