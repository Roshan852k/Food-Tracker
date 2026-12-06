import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/Toast'
import { CategoryBadge, PageHeader, Segmented } from '../components/ui'
import { api } from '../lib/api'
import { useReference } from '../lib/reference'
import { useTheme, type ThemeChoice } from '../lib/theme'
import type { Category } from '../lib/types'

export default function Settings() {
  const toast = useToast()
  const { choice, setChoice } = useTheme()
  const { categories, reload } = useReference()
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [toDelete, setToDelete] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState(false)

  const defaults = categories.filter((c) => c.is_default)
  const custom = categories.filter((c) => !c.is_default)

  const fail = (err: unknown, fallback: string) => toast.error(err instanceof Error ? err.message : fallback)

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    setAdding(true)
    try {
      await api.createCategory(newName.trim())
      toast.success('Category added')
      setNewName('')
      reload()
    } catch (err) {
      fail(err, 'Could not add category')
    } finally {
      setAdding(false)
    }
  }

  const saveRename = async (id: number) => {
    if (!editName.trim()) return
    try {
      await api.renameCategory(id, editName.trim())
      toast.success('Category renamed')
      setEditingId(null)
      reload()
    } catch (err) {
      fail(err, 'Could not rename category')
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api.deleteCategory(toDelete.id)
      toast.success('Category deleted')
      setToDelete(null)
      reload()
    } catch (err) {
      fail(err, 'Could not delete category')
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" />

      <section className="card space-y-3">
        <h2 className="font-semibold">Appearance</h2>
        <Segmented<ThemeChoice>
          label="Theme"
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'System' },
          ]}
        />
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-semibold">Categories</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            The built-in categories are fixed. Add your own for anything they don't cover.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {defaults.map((c) => (
            <CategoryBadge key={c.id} name={c.name} />
          ))}
        </div>

        <div>
          <span className="label">Your categories</span>
          {custom.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">None yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {custom.map((c) => (
                <li key={c.id} className="flex items-center gap-2 px-3 py-2">
                  {editingId === c.id ? (
                    <>
                      <input
                        className="input !py-1.5"
                        aria-label="Category name"
                        autoFocus
                        maxLength={80}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveRename(c.id)
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                      />
                      <button className="btn-ghost" aria-label="Save name" onClick={() => saveRename(c.id)}>
                        <Check className="h-4 w-4" />
                      </button>
                      <button className="btn-ghost" aria-label="Cancel" onClick={() => setEditingId(null)}>
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1">{c.name}</span>
                      <button
                        className="btn-ghost"
                        aria-label={`Rename ${c.name}`}
                        onClick={() => {
                          setEditingId(c.id)
                          setEditName(c.name)
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button className="btn-ghost hover:text-red-600" aria-label={`Delete ${c.name}`} onClick={() => setToDelete(c)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={add} className="flex gap-2">
          <input
            className="input"
            placeholder="New category name"
            aria-label="New category name"
            maxLength={80}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button className="btn-primary shrink-0" type="submit" disabled={adding || !newName.trim()}>
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
      </section>

      <section className="card space-y-2 text-sm">
        <h2 className="font-semibold">About</h2>
        <p className="text-slate-600 dark:text-slate-400">
          All times are in Indian Standard Time (IST, UTC+05:30).
        </p>
        <p className="text-slate-600 dark:text-slate-400">
          This is a personal diary with no login. It records what you ate and when — no calories, quantities or nutrition.
        </p>
      </section>

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete category?"
        message={toDelete ? `“${toDelete.name}” will be removed. Categories that are still used by entries can't be deleted.` : ''}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}