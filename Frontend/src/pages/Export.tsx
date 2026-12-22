import { Check, Copy, Download, FileText, Table } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/ui'
import { useToast } from '../components/Toast'
import { api, type ExportFormat } from '../lib/api'
import { todayISO, parseISODate, ymd } from '../lib/dates'

type Preset = '7d' | '30d' | 'month' | 'all' | 'custom'

const PRESETS: { value: Preset; label: string }[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom dates' },
]

const PROMPTS = [
  'Look at my eating pattern. Which meals or days look unbalanced, and what small changes would you suggest?',
  'How often do I eat protein-rich foods and fibre compared with the rest? What is missing?',
  'Find repeated foods and gaps (skipped meals, days with no entries) and summarise them.',
]

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

function shift(iso: string, days: number): string {
  const d = parseISODate(iso)
  d.setDate(d.getDate() + days)
  return ymd(d)
}

function rangeFor(preset: Preset, today: string): { start: string; end: string } {
  switch (preset) {
    case '7d':
      return { start: shift(today, -6), end: today }
    case '30d':
      return { start: shift(today, -29), end: today }
    case 'month':
      return { start: `${today.slice(0, 7)}-01`, end: today }
    default:
      return { start: '', end: '' }
  }
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Export() {
  const toast = useToast()
  const today = useMemo(() => todayISO(), [])
  const [preset, setPreset] = useState<Preset>('30d')
  const initial = rangeFor('30d', today)
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(initial.end)
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState<ExportFormat | 'copy' | null>(null)
  const [copied, setCopied] = useState(false)

  const invalid = Boolean(start && end && start > end)

  const choose = (p: Preset) => {
    setPreset(p)
    if (p !== 'custom') {
      const r = rangeFor(p, today)
      setStart(r.start)
      setEnd(r.end)
    }
  }

  // Live preview of how many entries the chosen range holds.
  useEffect(() => {
    if (invalid) {
      setCount(null)
      return
    }
    let cancelled = false
    setCount(null)
    api
      .entries({ start, end, page_size: 1 })
      .then((page) => !cancelled && setCount(page.total))
      .catch(() => !cancelled && setCount(null))
    return () => {
      cancelled = true
    }
  }, [start, end, invalid])

  const stamp = `food-diary_${start || 'all'}_to_${end || today}`

  const download = useCallback(
    async (format: ExportFormat) => {
      setBusy(format)
      try {
        if (format === 'csv') {
          // BOM so Excel opens UTF-8 CSV correctly.
          const text = await api.exportText('csv', start, end)
          saveBlob(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }), `${stamp}.csv`)
        } else {
          saveBlob(await api.exportBlob(format, start, end), `${stamp}.${format === 'pdf' ? 'pdf' : 'md'}`)
        }
        toast.success(format === 'csv' ? 'CSV downloaded' : 'Report downloaded')
      } catch (e) {
        toast.error(errorText(e))
      } finally {
        setBusy(null)
      }
    },
    [start, end, stamp, toast],
  )

  const copyReport = async () => {
    setBusy('copy')
    try {
      const text = await api.exportText('markdown', start, end)
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Report copied. Paste it into your AI chat.')
    } catch (e) {
      toast.error(e instanceof DOMException ? 'Copy was blocked by the browser. Use Download instead.' : errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const disabled = invalid || busy !== null || count === 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Export"
        subtitle="Download your diary for any date range to analyse it with AI or a spreadsheet."
      />

      <section className="card space-y-4">
        <h2 className="font-semibold">Date range</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Date range presets">
          {PRESETS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => choose(p.value)}
              aria-pressed={preset === p.value}
              className={preset === p.value ? 'btn-primary !py-1.5' : 'btn-secondary !py-1.5'}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">From</span>
            <input
              type="date"
              className="input"
              value={start}
              max={end || undefined}
              onChange={(e) => {
                setStart(e.target.value)
                setPreset('custom')
              }}
            />
          </label>
          <label className="block">
            <span className="label">To</span>
            <input
              type="date"
              className="input"
              value={end}
              min={start || undefined}
              onChange={(e) => {
                setEnd(e.target.value)
                setPreset('custom')
              }}
            />
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">Leave a date empty to include everything before or after it.</p>

        <p className="text-sm" role="status">
          {invalid ? (
            <span className="text-red-600 dark:text-red-400">The start date must be on or before the end date.</span>
          ) : count === null ? (
            <span className="text-slate-500 dark:text-slate-400">Counting entries…</span>
          ) : count === 0 ? (
            <span className="text-slate-500 dark:text-slate-400">No entries in this range.</span>
          ) : (
            <span>
              <strong>{count}</strong> {count === 1 ? 'entry' : 'entries'} will be exported.
            </span>
          )}
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card flex flex-col gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-emerald-600" /> AI report and PDF
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            A printable PDF with summary tables and a day-by-day log. Use Copy report to paste the same report as
            text into ChatGPT, Claude or Gemini.
          </p>
          <div className="mt-auto flex flex-wrap gap-2">
            <button className="btn-primary" disabled={disabled} onClick={() => download('pdf')}>
              <Download className="h-4 w-4" /> Download PDF
            </button>
            <button className="btn-secondary" disabled={disabled} onClick={copyReport}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              Copy report
            </button>
          </div>
        </div>

        <div className="card flex flex-col gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <Table className="h-5 w-5 text-emerald-600" /> Raw data (CSV)
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            One row per food: date, time, weekday, meal, food, category, nutrient tags, notes. Opens in Excel or
            Google Sheets, and AI tools can read it as an upload.
          </p>
          <div className="mt-auto">
            <button className="btn-secondary" disabled={disabled} onClick={() => download('csv')}>
              <Download className="h-4 w-4" /> Download CSV
            </button>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="font-semibold">Ideas for asking an AI</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {PROMPTS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Your export contains your food log. Only share it with tools you trust.
        </p>
      </section>
    </div>
  )
}