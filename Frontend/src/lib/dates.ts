import type { MealType } from './types'

/** The app always works in Indian Standard Time, whatever the device's own timezone is. */
export const TZ = 'Asia/Kolkata'
const IST_OFFSET = '+05:30' // India has no daylight saving, so the offset is fixed.

const pad = (n: number) => String(n).padStart(2, '0')

/** Plain calendar formatting of a Date built from y/m/d (used for calendar grid cells). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const istParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function ist(d: Date): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of istParts.formatToParts(d)) out[p.type] = p.value
  return out
}

/** The IST calendar date (YYYY-MM-DD) of an instant. */
export const toISODate = (d: Date) => {
  const p = ist(d)
  return `${p.year}-${p.month}-${p.day}`
}
export const todayISO = () => toISODate(new Date())

/** IST time as HH:mm for <input type="time">. */
export const toTimeInput = (d: Date) => {
  const p = ist(d)
  return `${p.hour}:${p.minute}`
}

/** Parse YYYY-MM-DD as a plain calendar date (new Date('YYYY-MM-DD') would be UTC). */
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

/** Combine IST date + time inputs into the instant the API stores. */
export function toConsumedAt(date: string, time: string): string {
  return new Date(`${date}T${time || '00:00'}:00${IST_OFFSET}`).toISOString()
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

export const formatDateLong = (iso: string) =>
  parseISODate(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const formatDateShort = (iso: string) =>
  parseISODate(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

export const formatDateTimeShort = (iso: string) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' })
  return `${date}, ${formatTime(iso)}`
}

/** Friendly "Today" / "Yesterday" / "3 days ago" / date for a recorded instant (IST days). */
export function relativeDay(iso: string): string {
  const then = toISODate(new Date(iso))
  const diff = Math.round((parseISODate(todayISO()).getTime() - parseISODate(then).getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  if (diff > 1 && diff < 7) return `${diff} days ago`
  return parseISODate(then).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Pick a sensible default meal for the current IST time of day. */
export function mealTypeForNow(types: MealType[], now = new Date()): MealType | undefined {
  const h = Number(ist(now).hour)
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