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
  '#14b8a6', // teal
  '#a855f7', // purple
  '#eab308', // yellow
  '#0ea5e9', // sky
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
  'Drinks and Beverages': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-200',
  'Dry Fruits and Nuts': 'bg-stone-200 text-stone-800 dark:bg-stone-700/60 dark:text-stone-200',
}
const FALLBACK = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'

export const badgeClass = (categoryName: string) => BADGES[categoryName] ?? FALLBACK

/** Nutrient tag styles: outlined so they read as tags, not as categories. */
const NUTRIENT_STYLES: Record<string, { on: string; off: string; dot: string }> = {
  Carbohydrates: { on: 'border-orange-500 bg-orange-100 text-orange-900 dark:bg-orange-900/50 dark:text-orange-100', off: 'hover:border-orange-400', dot: 'bg-orange-500' },
  Proteins: { on: 'border-red-500 bg-red-100 text-red-900 dark:bg-red-900/50 dark:text-red-100', off: 'hover:border-red-400', dot: 'bg-red-500' },
  Fats: { on: 'border-yellow-500 bg-yellow-100 text-yellow-900 dark:bg-yellow-900/50 dark:text-yellow-100', off: 'hover:border-yellow-400', dot: 'bg-yellow-500' },
  Antioxidants: { on: 'border-violet-500 bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-100', off: 'hover:border-violet-400', dot: 'bg-violet-500' },
  Probiotics: { on: 'border-teal-500 bg-teal-100 text-teal-900 dark:bg-teal-900/50 dark:text-teal-100', off: 'hover:border-teal-400', dot: 'bg-teal-500' },
  'Dietary Fiber': { on: 'border-lime-600 bg-lime-100 text-lime-900 dark:bg-lime-900/50 dark:text-lime-100', off: 'hover:border-lime-500', dot: 'bg-lime-600' },
}
const NUTRIENT_FALLBACK = { on: 'border-slate-500 bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100', off: 'hover:border-slate-400', dot: 'bg-slate-500' }
export const nutrientStyle = (name: string) => NUTRIENT_STYLES[name] ?? NUTRIENT_FALLBACK