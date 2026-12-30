import { useState } from 'react'
import { Check, Plus, Trash2, X } from 'lucide-react'
import type { QuickDicePool } from '../types/character'
import { createId } from '../utils/format'

interface QuickPoolsCardProps {
  quickPools: QuickDicePool[]
  totalWoundModifier: number
  onChangePools: (nextPools: QuickDicePool[]) => void
}

/**
 * Kompakte Schnellzugriff-Karte „WÜRFELPOOLS“ für die linke Core-Spalte.
 * Zeigt bei aktivem Wundmodifikator (< 0) dezent den modifizierten Pool an.
 */
export function QuickPoolsCard({
  quickPools,
  totalWoundModifier,
  onChangePools,
}: QuickPoolsCardProps) {
  const [showAddForm, setShowAddForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPool, setNewPool] = useState('6')

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editPool, setEditPool] = useState('')

  function handleAddSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = newName.trim()
    const parsed = Number(newPool)
    if (!trimmed || !Number.isFinite(parsed)) return

    const entry: QuickDicePool = {
      id: createId('qp'),
      name: trimmed,
      pool: Math.max(0, Math.round(parsed * 100) / 100),
    }

    onChangePools([...quickPools, entry])
    setNewName('')
    setNewPool('6')
    setShowAddForm(false)
  }

  function startEdit(entry: QuickDicePool) {
    setEditingId(entry.id)
    setEditName(entry.name)
    setEditPool(String(entry.pool))
  }

  function handleEditSubmit(event: React.FormEvent, id: string) {
    event.preventDefault()
    const trimmed = editName.trim()
    const parsed = Number(editPool)
    if (!trimmed || !Number.isFinite(parsed)) return

    const safePool = Math.max(0, Math.round(parsed * 100) / 100)
    onChangePools(
      quickPools.map((item) =>
        item.id === id ? { ...item, name: trimmed, pool: safePool } : item,
      ),
    )
    setEditingId(null)
  }

  function handleDelete(id: string) {
    if (editingId === id) setEditingId(null)
    onChangePools(quickPools.filter((item) => item.id !== id))
  }

  return (
    <section
      id="quick-pools-card"
      aria-labelledby="quick-pools-heading"
      className="wireframe-card flex flex-col gap-2.5 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3
          id="quick-pools-heading"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Würfelpools
        </h3>
        <button
          id="quick-pools-toggle-add"
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent-soft px-2 py-1 text-xs font-medium text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {showAddForm ? 'Abbrechen' : 'Pool'}
        </button>
      </div>

      {showAddForm && (
        <form
          id="quick-pools-add-form"
          onSubmit={handleAddSubmit}
          className="wireframe-inset flex flex-col gap-2 p-2.5"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Name
              <input
                id="quick-pool-add-name"
                type="text"
                required
                placeholder="z. B. Wahrnehmung"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Pool
              <input
                id="quick-pool-add-value"
                type="number"
                min={0}
                step={1}
                required
                value={newPool}
                onChange={(e) => setNewPool(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
              />
            </label>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              id="quick-pool-add-cancel"
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded border border-app-border-subtle px-2 py-1 text-[11px] text-app-text-muted hover:text-app-text"
            >
              Abbrechen
            </button>
            <button
              id="quick-pool-add-submit"
              type="submit"
              className="rounded border border-app-accent bg-app-accent px-2.5 py-1 text-[11px] font-semibold text-app-accent-ink hover:opacity-90"
            >
              Speichern
            </button>
          </div>
        </form>
      )}

      {quickPools.length === 0 ? (
        <div className="wireframe-inset px-2.5 py-3 text-center text-xs text-app-text-muted">
          Keine Pools angepinnt. Lege einen Pool an oder pinne eine Fertigkeit an.
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5" aria-label="Schnellzugriff-Würfelpools">
          {quickPools.map((entry) => {
            const isEditing = editingId === entry.id
            const modified = Math.max(0, Math.round((entry.pool + totalWoundModifier) * 100) / 100)
            const hasWoundPenalty = totalWoundModifier < 0

            if (isEditing) {
              return (
                <li key={entry.id} className="wireframe-inset p-2">
                  <form
                    onSubmit={(e) => handleEditSubmit(e, entry.id)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      id={`quick-pool-edit-name-${entry.id}`}
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      aria-label="Pool-Name bearbeiten"
                      className="min-w-0 flex-1 rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                    />
                    <input
                      id={`quick-pool-edit-value-${entry.id}`}
                      type="number"
                      min={0}
                      step={1}
                      required
                      value={editPool}
                      onChange={(e) => setEditPool(e.target.value)}
                      aria-label="Pool-Wert bearbeiten"
                      className="tabular-nums w-14 rounded border border-app-border bg-app-bg px-1.5 py-1 text-center text-xs text-app-text"
                    />
                    <button
                      id={`quick-pool-edit-save-${entry.id}`}
                      type="submit"
                      aria-label="Änderung speichern"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      id={`quick-pool-edit-cancel-${entry.id}`}
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Bearbeitung abbrechen"
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </form>
                </li>
              )
            }

            return (
              <li
                key={entry.id}
                id={`quick-pool-row-${entry.id}`}
                className="wireframe-inset flex items-center justify-between gap-2 px-2.5 py-1.5 transition-colors hover:border-app-border"
              >
                <button
                  id={`quick-pool-edit-${entry.id}`}
                  type="button"
                  onClick={() => startEdit(entry)}
                  title="Klicken zum Bearbeiten"
                  className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                >
                  <span className="truncate text-sm font-medium text-app-text">
                    {entry.name}
                  </span>
                  <span className="tabular-nums flex shrink-0 items-center gap-1 text-xs">
                    <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 font-semibold text-app-text">
                      {entry.pool} W
                    </span>
                    {hasWoundPenalty && (
                      <span
                        title={`Mit Wundmodifikator (${totalWoundModifier})`}
                        className="font-semibold text-status-warn"
                      >
                        → {modified}
                      </span>
                    )}
                  </span>
                </button>

                <button
                  id={`quick-pool-delete-${entry.id}`}
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  aria-label={`Würfelpool „${entry.name}“ löschen`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded p-1 text-app-text-muted transition-colors hover:bg-app-surface-hover hover:text-status-error"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
