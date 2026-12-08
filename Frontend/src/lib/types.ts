export interface MealType {
  id: number
  name: string
  display_order: number
}

export interface Category {
  id: number
  name: string
  is_default: boolean
}


export interface Nutrient {
  id: number
  name: string
  description: string
  display_order: number
}


export interface FoodEntry {
  id: number
  food_name: string
  category: Category
  meal_type: MealType
  nutrients: Nutrient[]
  consumed_at: string
  notes: string | null
  created_at: string
  updated_at: string
}

export interface EntryInput {
  food_name: string
  category_id: number
  meal_type_id: number
  consumed_at: string
  notes: string | null
  nutrient_ids: number[]
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface DayCount {
  date: string
  count: number
}

export interface DailyCounts {
  total: number
  meals: number
  fruits: number
  vegetables: number
  protein_rich: number
  meal_types_logged: number
}

export interface TimelineGroup {
  meal_type: MealType
  first_time: string
  entries: FoodEntry[]
}

export interface DailyDashboard {
  date: string
  is_future: boolean
  counts: DailyCounts
  timeline: TimelineGroup[]
}

export interface Summary {
  range_days: number
  total_entries: number
  days_logged: number
  avg_per_day: number
  current_streak: number
  last_logged_date: string | null
  recent_days: DayCount[]
}

export interface FoodSummary {
  food_name: string
  category: Category
  last_meal_type: MealType
  nutrients: Nutrient[]
  last_consumed_at: string
  times_consumed: number
}

export type Period = 'daily' | 'weekly' | 'monthly'

export interface LabelCount {
  label: string
  count: number
}

export interface Distribution {
  period: Period
  start: string
  end: string
  total: number
  items: LabelCount[]
}

export interface Trends {
  period: Period
  start: string
  end: string
  daily_counts: DayCount[]
  weekday_pattern: LabelCount[]
  category_trend: {
    categories: string[]
    points: { label: string; counts: Record<string, number> }[]
  }
}

export interface TopFood {
  food_name: string
  category: string
  count: number
  last_consumed_at: string
}

export interface MostConsumed {
  period: Period
  start: string
  end: string
  items: TopFood[]
}

export interface User {
  id: number
  email: string
  name: string
}
