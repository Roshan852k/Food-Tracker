/** Chart palette: distinct hues that stay readable on light and dark backgrounds. */
export const CHART_COLORS = [
  '#10b981', // emerald
  '#f59e0b', // amber
  '#6366f1', // indigo
  '#ef4444', // red
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#84cc16', // lime
  '#8b5cf6', // violet
  '#f97316', // orange
  '#64748b', // slate
]

/** Badge classes per default category. Full class names so Tailwind can see them. */
const BADGES: Record<string, string> = {
  Meals: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  Fruits: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200',
  Vegetables: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
  Juices: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200',
  Beverages: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  'Dairy Products': 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
  Snacks: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200',
  'Sweets and Desserts': 'bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-200',
  'Dry Fruits and Nuts': 'bg-stone-200 text-stone-800 dark:bg-stone-700/60 dark:text-stone-200',
}
const FALLBACK = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'

export const badgeClass = (categoryName: string) => BADGES[categoryName] ?? FALLBACK
