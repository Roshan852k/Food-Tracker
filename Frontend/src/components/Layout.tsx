import { BarChart3, CalendarDays, Download, History, Home, Moon, Plus, Settings, Sun, UtensilsCrossed } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useTheme } from '../lib/theme'

const NAV = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/add', label: 'Add Food', icon: Plus },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/history', label: 'Food History', icon: History },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/export', label: 'Export', icon: Download },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const sideLink = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive
      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
  }`

const tabLink = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
    isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
  }`

export function Layout() {
  const { isDark, toggle } = useTheme()

  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold">
          <UtensilsCrossed className="h-5 w-5 text-emerald-600" />
          Food Diary
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={sideLink}>
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <button className="btn-ghost justify-start gap-3 !px-3" onClick={toggle}>
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          {isDark ? 'Light mode' : 'Dark mode'}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 md:hidden">
          <div className="flex items-center gap-2 font-semibold">
            <UtensilsCrossed className="h-5 w-5 text-emerald-600" />
            Food Diary
          </div>
          <div className="flex items-center">
            <button className="btn-ghost" onClick={toggle} aria-label="Toggle dark mode">
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <NavLink to="/settings" className="btn-ghost" aria-label="Settings">
              <Settings className="h-5 w-5" />
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation with a prominent Add button */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex items-end border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900 md:hidden"
        aria-label="Main"
      >
        <NavLink to="/" end className={tabLink}>
          <Home className="h-5 w-5" />
          Home
        </NavLink>
        <NavLink to="/calendar" className={tabLink}>
          <CalendarDays className="h-5 w-5" />
          Calendar
        </NavLink>
        <NavLink to="/add" className="flex flex-1 justify-center" aria-label="Add food">
          <span className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-white dark:ring-slate-900">
            <Plus className="h-7 w-7" />
          </span>
        </NavLink>
        <NavLink to="/history" className={tabLink}>
          <History className="h-5 w-5" />
          History
        </NavLink>
        <NavLink to="/analytics" className={tabLink}>
          <BarChart3 className="h-5 w-5" />
          Analytics
        </NavLink>
      </nav>
    </div>
  )
}