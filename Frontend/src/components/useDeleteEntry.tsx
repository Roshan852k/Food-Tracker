import { useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { FoodEntry } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { useToast } from './Toast'

/** Returns a `requestDelete(entry)` function plus the confirmation dialog to render. */
export function useDeleteEntry(onDeleted: () => void): {
  requestDelete: (entry: FoodEntry) => void
  dialog: ReactNode
} {
  const toast = useToast()
  const [target, setTarget] = useState<FoodEntry | null>(null)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    if (!target) return
    setBusy(true)
    try {
      await api.deleteEntry(target.id)
      toast.success(`Deleted ${target.food_name}`)
      setTarget(null)
      onDeleted()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete entry')
    } finally {
      setBusy(false)
    }
  }

  const dialog = (
    <ConfirmDialog
      open={target !== null}
      title="Delete this entry?"
      message={target ? `“${target.food_name}” will be removed from your diary.` : ''}
      busy={busy}
      onConfirm={confirm}
      onCancel={() => setTarget(null)}
    />
  )
  return { requestDelete: setTarget, dialog }
}
