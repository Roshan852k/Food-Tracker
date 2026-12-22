import { BarChart3, Download } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, PageHeader, Segmented, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { CHART_COLORS, nutrientStyle } from '../lib/colors'
import { formatDateShort, parseISODate } from '../lib/dates'
import type { Period, TopFood } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const PERIOD_LABEL: Record<Period, string> = { daily: 'today', weekly: 'the last 7 days', monthly: 'the last 30 days' }

const tick = { fontSize: 12, fill: 'currentColor' }
const tooltipProps = {
  contentStyle: {
    background: 'var(--tooltip-bg)',
    border: '1px solid var(--tooltip-border)',
    color: 'var(--tooltip-fg)',
    borderRadius: 12,
    fontSize: 13,
  },
  itemStyle: { color: 'var(--tooltip-fg)' },
  labelStyle: { color: 'var(--tooltip-fg)', fontWeight: 600 },
  cursor: { fill: 'rgba(100,116,139,0.12)' },
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      <div className="mt-3 text-slate-500 dark:text-slate-400">{children}</div>
    </section>
  )
}

function TopList({ title, items, empty }: { title: string; items: TopFood[]; empty: string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <ChartCard title={title}>
      {items.length === 0 ? (
        <p className="py-4 text-sm">{empty}</p>
      ) : (
        <ol className="space-y-2.5">
          {items.map((item) => (
            <li key={item.food_name} className="text-slate-900 dark:text-slate-100">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{item.food_name}</span>
                <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{item.count}×</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  )
}

export default function Analytics() {
  const [period, setPeriod] = useState<Period>('weekly')

  const { data, loading, error, reload } = useAsync(async () => {
    const [categories, meals, nutrients, trends, foods, fruits, vegetables] = await Promise.all([
      api.categoryDistribution(period),
      api.mealDistribution(period),
      api.nutrientDistribution(period),
      api.trends(period),
      api.mostConsumed(period, undefined, 8),
      api.mostConsumed(period, 'Fruits', 6),
      api.mostConsumed(period, 'Vegetables', 6),
    ])
    return { categories, meals, nutrients, trends, foods, fruits, vegetables }
  }, [period])

  const dayLabel = (iso: string) =>
    period === 'weekly'
      ? parseISODate(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric' })
      : formatDateShort(iso)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        subtitle="Based on what you've recorded — counts only."
        action={
          <Segmented
            label="Period"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'daily', label: 'Day' },
              { value: 'weekly', label: 'Week' },
              { value: 'monthly', label: 'Month' },
            ]}
          />
        }
      />

      <Link to="/export" className="btn-secondary w-full sm:w-auto">
        <Download className="h-4 w-4" /> Export data for AI analysis
      </Link>

      {loading && !data ? (
        <Spinner />
      ) : error || !data ? (
        <ErrorState message={error ?? 'Could not load analytics'} onRetry={reload} />
      ) : data.categories.total === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title={`No entries for ${PERIOD_LABEL[period]}`}
            hint="Log some food and your patterns will show up here."
          />
        </div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data.categories.total} {data.categories.total === 1 ? 'item' : 'items'} recorded in {PERIOD_LABEL[period]}.
          </p>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard title="Category distribution" subtitle="What kinds of food you record">
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="h-48 w-48 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.categories.items}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={46}
                        outerRadius={86}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {data.categories.items.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip {...tooltipProps} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="w-full space-y-1.5 text-sm text-slate-900 dark:text-slate-100">
                  {data.categories.items.map((item, i) => (
                    <li key={item.label} className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {item.count} · {Math.round((item.count / data.categories.total) * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </ChartCard>

            <ChartCard title="Meal distribution" subtitle="Items recorded per meal">
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.meals.items} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid horizontal={false} stroke="currentColor" strokeOpacity={0.15} />
                    <XAxis type="number" allowDecimals={false} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                    <YAxis type="category" dataKey="label" width={96} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="count" name="Items" fill="#10b981" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          <ChartCard
            title="Nutrient groups"
            subtitle={`Items tagged with each group, out of ${data.nutrients.total} recorded`}
          >
            <ul className="space-y-3 text-slate-900 dark:text-slate-100">
              {data.nutrients.items.map((item) => {
                const pct = data.nutrients.total ? Math.round((item.count / data.nutrients.total) * 100) : 0
                return (
                  <li key={item.label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{item.label}</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {item.count} · {pct}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${nutrientStyle(item.label).dot}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-xs">Foods you didn't tag aren't counted in any group.</p>
          </ChartCard>

          {period !== 'daily' && (
            <>
              <ChartCard title="Daily food entries" subtitle="How many items you recorded each day">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.trends.daily_counts} margin={{ left: -12, right: 8 }}>
                      <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={dayLabel}
                        tick={tick}
                        interval={period === 'monthly' ? 4 : 0}
                        stroke="currentColor"
                        strokeOpacity={0.3}
                      />
                      <YAxis allowDecimals={false} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                      <Tooltip {...tooltipProps} labelFormatter={(v) => dayLabel(String(v))} />
                      <Bar dataKey="count" name="Items" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>

              <div className="grid gap-4 lg:grid-cols-2">
                <ChartCard title="Weekly pattern" subtitle="Which weekdays you record the most">
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.trends.weekday_pattern} margin={{ left: -12, right: 8 }}>
                        <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                        <XAxis dataKey="label" tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                        <YAxis allowDecimals={false} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                        <Tooltip {...tooltipProps} />
                        <Bar dataKey="count" name="Items" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title="Category trend"
                  subtitle={period === 'monthly' ? 'Items per category, by week' : 'Items per category, by day'}
                >
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.trends.category_trend.points.map((p) => ({ label: p.label, ...p.counts }))}
                        margin={{ left: -12, right: 8 }}
                      >
                        <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
                        <XAxis dataKey="label" tickFormatter={dayLabel} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                        <YAxis allowDecimals={false} tick={tick} stroke="currentColor" strokeOpacity={0.3} />
                        <Tooltip {...tooltipProps} labelFormatter={(v) => dayLabel(String(v))} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        {data.trends.category_trend.categories.map((name, i) => (
                          <Bar key={name} dataKey={name} stackId="a" fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>
            </>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <TopList title="Most frequent foods" items={data.foods.items} empty="Nothing recorded yet." />
            <TopList title="Top fruits" items={data.fruits.items} empty="No fruits recorded in this period." />
            <TopList title="Top vegetables" items={data.vegetables.items} empty="No vegetables recorded in this period." />
          </div>
        </div>
      )}
    </div>
  )
}