import { useMemo, useState } from 'react'
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import { readStoredAttributesData } from '../attributes/model'
import {
  IMPLANT_GRADE_LABELS,
  calculateEssenceSummary,
  formatEssence2,
  getCyberBiowareData,
  roundEssence,
  type ImplantCategory,
  type ImplantGrade,
  type ImplantItem,
} from './model'

const GRADES: readonly ImplantGrade[] = [
  'STANDARD',
  'ALPHA',
  'BETA',
  'DELTA',
  'GEBRAUCHT',
  'KULTIVIERT',
] as const

/**
 * Modul `cyber_bioware` (Bereich Maschine):
 * - Essenz-Übersicht mit Fortschrittsbalken und automatischer SR4-Regel
 *   (nur der größere Gesamtwert zählt voll, der kleinere wird halbiert).
 * - Getrennte Sektionen für CYBERWARE und BIOWARE.
 */
export function CyberBiowareModule({
  character,
  onUpdateCharacter,
}: SheetModuleProps) {
  const data = useMemo(() => getCyberBiowareData(character), [character])
  const summary = useMemo(() => calculateEssenceSummary(data.items, 6), [data.items])

  const cyberItems = useMemo(
    () => data.items.filter((item) => item.category === 'CYBERWARE'),
    [data.items],
  )
  const bioItems = useMemo(
    () => data.items.filter((item) => item.category === 'BIOWARE'),
    [data.items],
  )

  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<ImplantCategory>('CYBERWARE')
  const [grade, setGrade] = useState<ImplantGrade>('STANDARD')
  const [ratingInput, setRatingInput] = useState('')
  const [essenceInput, setEssenceInput] = useState('0.2')
  const [effect, setEffect] = useState('')
  const [book, setBook] = useState('')
  const [page, setPage] = useState('')

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editGrade, setEditGrade] = useState<ImplantGrade>('STANDARD')
  const [editEssence, setEditEssence] = useState('')
  const [editEffect, setEditEffect] = useState('')

  function commitItems(nextItems: ImplantItem[]) {
    const nextSummary = calculateEssenceSummary(nextItems, 6)
    const nextModulesData: Record<string, unknown> = {
      ...character.modulesData,
      cyberBioware: { items: nextItems },
    }

    // Falls Attribute gepflegt sind, verbleibende Essenz automatisch synchronisieren.
    const storedAttrs = readStoredAttributesData(character)
    if (storedAttrs) {
      nextModulesData.attributes = {
        ...storedAttrs,
        items: storedAttrs.items.map((attr) =>
          attr.key === 'ESS' ? { ...attr, base: nextSummary.remainingEssence } : attr,
        ),
      }
    }

    onUpdateCharacter({
      ...character,
      modulesData: nextModulesData,
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function handleAddSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return

    const parsedEss = Number(essenceInput.replace(',', '.'))
    const essenceCost = Number.isFinite(parsedEss)
      ? Math.max(0, roundEssence(parsedEss))
      : 0

    const trimmedRating = ratingInput.trim()
    const parsedRating = trimmedRating === '' ? undefined : Number(trimmedRating)
    const rating =
      parsedRating !== undefined && Number.isFinite(parsedRating)
        ? Math.max(0, Math.floor(parsedRating))
        : undefined

    const newItem: ImplantItem = {
      id: createId('imp'),
      name: trimmedName,
      category,
      grade,
      ...(rating !== undefined ? { rating } : {}),
      essenceCost,
      effect: effect.trim(),
      ...(book.trim() ? { book: book.trim() } : {}),
      ...(page.trim() ? { page: page.trim() } : {}),
    }

    commitItems([...data.items, newItem])
    setName('')
    setRatingInput('')
    setEssenceInput('0.2')
    setEffect('')
    setBook('')
    setPage('')
    setShowForm(false)
  }

  function startEdit(item: ImplantItem) {
    setEditingId(item.id)
    setEditName(item.name)
    setEditGrade(item.grade)
    setEditEssence(String(item.essenceCost))
    setEditEffect(item.effect)
  }

  function handleSaveEdit(event: React.FormEvent, id: string) {
    event.preventDefault()
    const parsedEss = Number(editEssence.replace(',', '.'))
    if (!editName.trim() || !Number.isFinite(parsedEss)) return
    const nextItems = data.items.map((item) =>
      item.id === id
        ? {
            ...item,
            name: editName.trim(),
            grade: editGrade,
            essenceCost: Math.max(0, roundEssence(parsedEss)),
            effect: editEffect.trim(),
          }
        : item,
    )
    commitItems(nextItems)
    setEditingId(null)
  }

  function handleDelete(id: string) {
    commitItems(data.items.filter((item) => item.id !== id))
  }

  const percent = Math.max(0, Math.min(100, (summary.remainingEssence / 6) * 100))
  const isDepleted = summary.remainingEssence <= 0
  const isLow = !isDepleted && summary.remainingEssence <= 1.5
  const barClass = isDepleted
    ? 'bg-status-error'
    : isLow
      ? 'bg-status-warn'
      : 'bg-app-accent'

  function renderImplantList(items: ImplantItem[], sectionId: string, emptyText: string) {
    if (items.length === 0) {
      return (
        <div className="wireframe-inset px-3 py-3 text-xs text-app-text-muted">
          {emptyText}
        </div>
      )
    }
    return (
      <ul id={sectionId} className="flex flex-col gap-2">
        {items.map((item) => {
          const isEditing = editingId === item.id

          if (isEditing) {
            return (
              <li key={item.id} className="wireframe-inset p-2.5">
                <form
                  onSubmit={(e) => handleSaveEdit(e, item.id)}
                  className="flex flex-col gap-2"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      id={`implant-edit-name-${item.id}`}
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text sm:col-span-2"
                    />
                    <input
                      id={`implant-edit-essence-${item.id}`}
                      type="number"
                      min={0}
                      step={0.01}
                      required
                      value={editEssence}
                      onChange={(e) => setEditEssence(e.target.value)}
                      className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      id={`implant-edit-grade-${item.id}`}
                      value={editGrade}
                      onChange={(e) => setEditGrade(e.target.value as ImplantGrade)}
                      className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          {IMPLANT_GRADE_LABELS[g]}
                        </option>
                      ))}
                    </select>
                    <input
                      id={`implant-edit-effect-${item.id}`}
                      type="text"
                      placeholder="Kurz-Effekt"
                      value={editEffect}
                      onChange={(e) => setEditEffect(e.target.value)}
                      className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text sm:col-span-2"
                    />
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      id={`implant-edit-save-${item.id}`}
                      type="submit"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </li>
            )
          }

          return (
            <li
              key={item.id}
              id={`implant-card-${item.id}`}
              className="wireframe-inset flex items-start justify-between gap-2 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="break-words text-sm font-medium text-app-text">
                    {item.name}
                  </span>
                  {item.rating !== undefined && (
                    <span className="tabular-nums rounded border border-app-accent/50 bg-app-accent-soft/60 px-1.5 py-0.5 text-[11px] font-medium text-app-accent">
                      St. {item.rating}
                    </span>
                  )}
                  <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[11px] text-app-text-muted">
                    {IMPLANT_GRADE_LABELS[item.grade]}
                  </span>
                </div>

                {item.effect && (
                  <p className="mt-1 break-words text-xs text-app-text-muted">
                    {item.effect}
                  </p>
                )}

                {(item.book || item.page) && (
                  <div className="mt-1 text-[11px] text-app-text-muted">
                    Quelle:{' '}
                    {[item.book, item.page ? `S. ${item.page}` : '']
                      .filter(Boolean)
                      .join(', ')}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="tabular-nums rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-xs font-semibold text-app-text">
                  -{formatEssence2(item.essenceCost)} ESS
                </span>
                <div className="flex items-center gap-1">
                  <button
                    id={`implant-edit-${item.id}`}
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label={`Implantat „${item.name}“ bearbeiten`}
                    className="rounded p-1 text-app-text-muted hover:bg-app-surface-hover hover:text-app-accent"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    id={`implant-delete-${item.id}`}
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Implantat „${item.name}“ löschen`}
                    className="rounded p-1 text-app-text-muted hover:bg-app-surface-hover hover:text-status-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Essenz-Übersicht mit Fortschrittsbalken & SR4-Essenzregel */}
      <section
        className={`wireframe-inset flex flex-col gap-2.5 p-3 ${
          isDepleted ? 'border-status-error bg-status-error-bg/50' : ''
        }`}
        aria-labelledby="cyber-essence-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="cyber-essence-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Verbleibende Essenz
          </h3>
          <span
            id="cyber-essence-remaining"
            className={`tabular-nums text-base font-semibold ${
              isDepleted ? 'text-status-error' : isLow ? 'text-status-warn' : 'text-app-text'
            }`}
          >
            {formatEssence2(summary.remainingEssence)}{' '}
            <span className="text-xs font-normal text-app-text-muted">/ 6,00</span>
          </span>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full border border-app-border-subtle bg-app-bg"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={6}
          aria-valuenow={Math.max(0, summary.remainingEssence)}
          aria-label="Verbleibende Essenz"
        >
          <div
            className={`h-full transition-all ${barClass}`}
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="rounded border border-app-border-subtle bg-app-bg px-2 py-1.5">
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase text-app-text-muted">
              <span>Cyber</span>
              {summary.dominant === 'BIOWARE' && summary.cyberRaw > 0 && (
                <span className="text-app-accent">÷2</span>
              )}
            </div>
            <div className="tabular-nums font-semibold text-app-text">
              {formatEssence2(summary.cyberRaw)}
              {summary.dominant === 'BIOWARE' && summary.cyberRaw > 0 && (
                <span className="text-[11px] font-normal text-app-text-muted">
                  {' '}
                  → {formatEssence2(summary.cyberEffective)}
                </span>
              )}
            </div>
          </div>

          <div className="rounded border border-app-border-subtle bg-app-bg px-2 py-1.5">
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase text-app-text-muted">
              <span>Bio</span>
              {(summary.dominant === 'CYBERWARE' || summary.dominant === 'EQUAL') &&
                summary.bioRaw > 0 && <span className="text-app-accent">÷2</span>}
            </div>
            <div className="tabular-nums font-semibold text-app-text">
              {formatEssence2(summary.bioRaw)}
              {(summary.dominant === 'CYBERWARE' || summary.dominant === 'EQUAL') &&
                summary.bioRaw > 0 && (
                  <span className="text-[11px] font-normal text-app-text-muted">
                    {' '}
                    → {formatEssence2(summary.bioEffective)}
                  </span>
                )}
            </div>
          </div>

          <div className="rounded border border-app-border-subtle bg-app-bg px-2 py-1.5">
            <div className="text-[10px] uppercase text-app-text-muted">Verlust</div>
            <div className="tabular-nums font-semibold text-app-text">
              -{formatEssence2(summary.effectiveLoss)}
            </div>
          </div>
        </div>
        <p className="text-[11px] text-app-text-muted">
          SR4-Regel: Der größere Gesamtwert (Cyberware oder Bioware) zählt voll, der kleinere
          wird halbiert.
        </p>
      </section>

      {/* Aktionsleiste & Formular */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-app-text-muted">
          {data.items.length} Implantate erfasst
        </span>
        <button
          id="cyber-toggle-form"
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded border border-app-accent bg-app-accent px-2.5 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {showForm ? 'Abbrechen' : 'Implantat hinzufügen'}
        </button>
      </div>

      {showForm && (
        <form
          id="cyber-add-form"
          onSubmit={handleAddSubmit}
          className="wireframe-inset flex flex-col gap-2.5 p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted sm:col-span-2">
              Name
              <input
                id="implant-form-name"
                type="text"
                required
                placeholder="z. B. Datenbuchse, Muskelstraffung"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Kategorie
              <select
                id="implant-form-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ImplantCategory)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
              >
                <option value="CYBERWARE">Cyberware</option>
                <option value="BIOWARE">Bioware</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Grad
              <select
                id="implant-form-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value as ImplantGrade)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {IMPLANT_GRADE_LABELS[g]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Essenzkosten
              <input
                id="implant-form-essence"
                type="number"
                min={0}
                step={0.01}
                required
                value={essenceInput}
                onChange={(e) => setEssenceInput(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Stufe (opt.)
              <input
                id="implant-form-rating"
                type="number"
                min={0}
                step={1}
                placeholder="—"
                value={ratingInput}
                onChange={(e) => setRatingInput(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/50"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-app-text-muted">
            Kurz-Effekt
            <input
              id="implant-form-effect"
              type="text"
              placeholder="z. B. +1 GES, direkte DNI-Verbindung"
              value={effect}
              onChange={(e) => setEffect(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <input
              id="implant-form-book"
              type="text"
              placeholder="Buch (optional)"
              value={book}
              onChange={(e) => setBook(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
            <input
              id="implant-form-page"
              type="text"
              placeholder="Seite (optional)"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
          </div>

          <div className="flex justify-end">
            <button
              id="implant-form-submit"
              type="submit"
              className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
            >
              Implantat speichern
            </button>
          </div>
        </form>
      )}

      {/* Sektion 1: CYBERWARE */}
      <section className="flex flex-col gap-2" aria-labelledby="cyberware-heading">
        <div className="flex items-center justify-between">
          <h3
            id="cyberware-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Cyberware ({cyberItems.length})
          </h3>
          <span className="tabular-nums text-xs text-app-text-muted">
            Summe: {formatEssence2(summary.cyberRaw)} ESS
          </span>
        </div>
        {renderImplantList(
          cyberItems,
          'cyberware-list',
          'Noch keine Cyberware eingetragen.',
        )}
      </section>

      {/* Sektion 2: BIOWARE */}
      <section
        className="flex flex-col gap-2 border-t border-app-border-subtle pt-3"
        aria-labelledby="bioware-heading"
      >
        <div className="flex items-center justify-between">
          <h3
            id="bioware-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Bioware ({bioItems.length})
          </h3>
          <span className="tabular-nums text-xs text-app-text-muted">
            Summe: {formatEssence2(summary.bioRaw)} ESS
          </span>
        </div>
        {renderImplantList(
          bioItems,
          'bioware-list',
          'Noch keine Bioware eingetragen.',
        )}
      </section>
    </div>
  )
}
