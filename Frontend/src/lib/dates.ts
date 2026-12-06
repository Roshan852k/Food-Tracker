import type { MealType } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD (not UTC). */
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayISO = () => toISODate(new Date())

/** Local time as HH:mm for <input type="time">. */
export const toTimeInput = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Parse YYYY-MM-DD as a local date (new Date('YYYY-MM-DD') would be UTC). */
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** Combine local date + time inputs into an ISO instant (with UTC "Z"), which the API stores. */
export function toConsumedAt(date: string, time: string): string {
  return new Date(`${date}T${time || '00:00'}:00`).toISOString()
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export const formatDateLong = (iso: string) =>
  parseISODate(iso).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateShort = (iso: string) =>
  parseISODate(iso).toLocaleDateString([], { day: 'numeric', month: 'short' })

export const formatDateTimeShort = (iso: string) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(iso)}`
}

/** Friendly "Today" / "Yesterday" / "3 days ago" / date for a recorded instant. */
export function relativeDay(iso: string): string {
  const then = new Date(iso)
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diff = Math.round((start(new Date()) - start(then)) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff > 1 && diff < 7) return `${diff} days ago`
  return then.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Pick a sensible default meal for the current time of day. */
export function mealTypeForNow(types: MealType[], now = new Date()): MealType | undefined {
  const h = now.getHours()
  const name =
    h < 5 ? 'Before Bed'
    : h < 10 ? 'Breakfast'
    : h < 12 ? 'Mid-Morning'
    : h < 16 ? 'Lunch'
    : h < 19 ? 'Evening Snacks'
    : h < 22 ? 'Dinner'
    : 'Before Bed'
  return types.find((t) => t.name === name) ?? types[0]
}
