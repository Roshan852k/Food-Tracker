import type {
  Category,
  DailyDashboard,
  DayCount,
  Distribution,
  EntryInput,
  FoodEntry,
  FoodSummary,
  MealType,
  MostConsumed,
  Nutrient,
  Page,
  Period,
  Summary,
  Trends,
} from './types'

// Backend origin from the build-time env variable VITE_API_URL (no trailing slash).
// Empty in development: Vite proxies /api to the local backend (see vite.config.ts).
const BASE = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')}/api/v1`

/** Sent with every request so the server computes days in IST. */
export const TZ = 'Asia/Kolkata'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Params = Record<string, string | number | undefined | null>

function errorMessage(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const item = d as { loc?: unknown[]; msg?: string }
        const field = item.loc && item.loc.length > 1 ? `${String(item.loc[item.loc.length - 1])}: ` : ''
        return `${field}${item.msg ?? 'invalid value'}`
      })
      .join('; ')
  }
  return fallback
}

async function request<T>(
  method: string,
  path: string,
  opts: { params?: Params; body?: unknown } = {},
): Promise<T> {
  const url = new URL(BASE + path, window.location.origin)
  url.searchParams.set('tz', TZ)
  for (const [key, value] of Object.entries(opts.params ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }

  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.')
  }

  if (response.status === 204) return undefined as T

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, errorMessage(body, `Request failed (${response.status})`))
  return body as T
}

async function requestFile(path: string, params: Params): Promise<Response> {
  const url = new URL(BASE + path, window.location.origin)
  url.searchParams.set('tz', TZ)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  let response: Response
  try {
    response = await fetch(url)
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.')
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    throw new ApiError(response.status, errorMessage(body, `Request failed (${response.status})`))
  }
  return response
}

export type ExportFormat = 'csv' | 'markdown' | 'pdf'

export interface EntryQuery {
  start?: string
  end?: string
  category_id?: number | ''
  meal_type_id?: number | ''
  nutrient_id?: number | ''
  q?: string
  sort?: 'consumed_at' | 'food_name' | 'created_at'
  order?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

export interface HistoryQuery {
  q?: string
  category_id?: number | ''
  meal_type_id?: number | ''
  nutrient_id?: number | ''
  start?: string
  end?: string
  sort?: 'last_consumed' | 'times_consumed' | 'food_name'
  page?: number
  page_size?: number
}

export const api = {
  categories: () => request<Category[]>('GET', '/categories'),
  createCategory: (name: string) => request<Category>('POST', '/categories', { body: { name } }),
  renameCategory: (id: number, name: string) =>
    request<Category>('PUT', `/categories/${id}`, { body: { name } }),
  deleteCategory: (id: number) => request<void>('DELETE', `/categories/${id}`),
  mealTypes: () => request<MealType[]>('GET', '/meal-types'),
  nutrients: () => request<Nutrient[]>('GET', '/nutrients'),

  entries: (query: EntryQuery = {}) => request<Page<FoodEntry>>('GET', '/food-entries', { params: { ...query } }),
  entry: (id: number) => request<FoodEntry>('GET', `/food-entries/${id}`),
  entryDates: (month: string) => request<DayCount[]>('GET', '/food-entries/dates', { params: { month } }),
  createEntries: (items: EntryInput[]) =>
    request<FoodEntry[]>('POST', '/food-entries/bulk', { body: { items } }),
  updateEntry: (id: number, data: EntryInput) => request<FoodEntry>('PUT', `/food-entries/${id}`, { body: data }),
  deleteEntry: (id: number) => request<void>('DELETE', `/food-entries/${id}`),

  daily: (date?: string) => request<DailyDashboard>('GET', '/dashboard/daily', { params: { date } }),
  summary: (days = 7) => request<Summary>('GET', '/dashboard/summary', { params: { days } }),

  history: (query: HistoryQuery = {}) => request<Page<FoodSummary>>('GET', '/history', { params: { ...query } }),
  recentFoods: (limit = 12, q?: string) =>
    request<FoodSummary[]>('GET', '/history/recent-foods', { params: { limit, q } }),

  exportText: async (format: ExportFormat, start?: string, end?: string) =>
    (await requestFile('/export', { format, start, end })).text(),
  exportBlob: async (format: ExportFormat, start?: string, end?: string) =>
    (await requestFile('/export', { format, start, end })).blob(),

  categoryDistribution: (period: Period) =>
    request<Distribution>('GET', '/analytics/category-distribution', { params: { period } }),
  mealDistribution: (period: Period) =>
    request<Distribution>('GET', '/analytics/meal-distribution', { params: { period } }),
  nutrientDistribution: (period: Period) =>
    request<Distribution>('GET', '/analytics/nutrient-distribution', { params: { period } }),
  trends: (period: Period) => request<Trends>('GET', '/analytics/consumption-trends', { params: { period } }),
  mostConsumed: (period: Period, category?: string, limit = 8) =>
    request<MostConsumed>('GET', '/analytics/most-consumed-foods', { params: { period, category, limit } }),
}