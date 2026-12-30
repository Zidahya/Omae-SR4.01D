import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { SourceReference } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'

export type DossierEntryKind = 'Fertigkeit' | 'Ausrüstung' | 'Vorteil' | 'Notiz'

interface DossierEntry {
  id: string
  kind: DossierEntryKind
  label: string
  value: string
  notes: string
  sourceRef?: SourceReference
}

interface DossierModuleData {
  entries?: DossierEntry[]
}

function readDossierEntries(modulesData: Record<string, unknown>): DossierEntry[] {
  const raw = modulesData.dossier
  if (!raw || typeof raw !== 'object') return []
  const data = raw as DossierModuleData
  return Array.isArray(data.entries) ? data.entries : []
}

/**
 * Drittes Starter-Modul `dossier`: Ermöglicht freie Charakter-Notizen und
 * dynamisch angelegte Einträge (mit optionalem Buch-/Seitenverweis) sowie das
 * direkte Testen des Slot-Wechsels zwischen Slot A und Slot B.
 */
export function DossierModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const [kind, setKind] = useState<DossierEntryKind>('Ausrüstung')
  const [label, setLabel] = useState('')
  const [value, setValue] = useState('')
  const [notes, setNotes] = useState('')
  const [book, setBook] = useState('')
  const [page, setPage] = useState('')

  const entries = readDossierEntries(character.modulesData)

  function handleNotesChange(nextNotes: string) {
    onUpdateCharacter({
      ...character,
      meta: {
        ...character.meta,
        notes: nextNotes,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function handleAddEntry(event: React.FormEvent) {
    event.preventDefault()
    if (!label.trim()) return

    const trimmedBook = book.trim()
    const trimmedPage = page.trim()
    const newEntry: DossierEntry = {
      id: createId('dos'),
      kind,
      label: label.trim(),
      value: value.trim(),
      notes: notes.trim(),
      sourceRef:
        trimmedBook || trimmedPage
          ? { book: trimmedBook || undefined, page: trimmedPage || undefined }
          : undefined,
    }

    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        dossier: {
          entries: [newEntry, ...entries],
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })

    setLabel('')
    setValue('')
    setNotes('')
    setBook('')
    setPage('')
  }

  function handleDeleteEntry(entryId: string) {
    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        dossier: {
          entries: entries.filter((entry) => entry.id !== entryId),
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-1.5">
        <label
          htmlFor="dossier-meta-notes"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Charakter-Notizen
        </label>
        <textarea
          id="dossier-meta-notes"
          rows={3}
          value={character.meta.notes}
          onChange={(e) => handleNotesChange(e.target.value)}
          placeholder="Hintergrund, laufende Fäden, Kampagnen-Notizen…"
          className="w-full rounded border border-app-border-subtle bg-app-surface-muted px-2.5 py-2 text-sm text-app-text placeholder:text-app-text-muted/60 focus:border-app-accent"
        />
      </section>

      <section className="flex flex-col gap-2 border-t border-app-border-subtle pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-app-text-muted">
          Freie Einträge ({entries.length})
        </h3>
        <p className="text-xs text-app-text-muted">
          Lege eigene Fertigkeiten, Ausrüstung oder Vorteile dynamisch an – optional mit Buch- und
          Seitenverweis.
        </p>

        <form onSubmit={handleAddEntry} className="wireframe-inset flex flex-col gap-2 p-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              id="dossier-entry-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as DossierEntryKind)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
            >
              <option value="Fertigkeit">Fertigkeit</option>
              <option value="Ausrüstung">Ausrüstung</option>
              <option value="Vorteil">Vorteil</option>
              <option value="Notiz">Notiz</option>
            </select>
            <input
              id="dossier-entry-label"
              type="text"
              required
              placeholder="Bezeichnung"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60 sm:col-span-2"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              id="dossier-entry-value"
              type="text"
              placeholder="Stufe / Wert (z. B. 4)"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
            <input
              id="dossier-entry-book"
              type="text"
              placeholder="Buch (optional)"
              value={book}
              onChange={(e) => setBook(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
            <input
              id="dossier-entry-page"
              type="text"
              placeholder="Seite (optional)"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
          </div>
          <input
            id="dossier-entry-notes"
            type="text"
            placeholder="Kurze Notiz (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
          />
          <div className="flex justify-end">
            <button
              id="dossier-entry-submit"
              type="submit"
              className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Eintrag hinzufügen
            </button>
          </div>
        </form>

        {entries.length > 0 && (
          <ul className="flex flex-col gap-2">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="wireframe-inset flex items-start justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[11px] text-app-text-muted">
                      {entry.kind}
                    </span>
                    <span className="break-words text-sm font-medium text-app-text">
                      {entry.label}
                    </span>
                    {entry.value && (
                      <span className="tabular-nums rounded border border-app-accent/50 bg-app-accent-soft/50 px-1.5 py-0.5 text-[11px] font-medium text-app-accent">
                        {entry.value}
                      </span>
                    )}
                  </div>
                  {entry.notes && (
                    <p className="mt-0.5 break-words text-xs text-app-text-muted">{entry.notes}</p>
                  )}
                  {(entry.sourceRef?.book || entry.sourceRef?.page) && (
                    <div className="mt-1 text-[11px] text-app-text-muted">
                      Quelle:{' '}
                      {[entry.sourceRef.book, entry.sourceRef.page ? `S. ${entry.sourceRef.page}` : '']
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                </div>
                <button
                  id={`dossier-delete-${entry.id}`}
                  type="button"
                  onClick={() => handleDeleteEntry(entry.id)}
                  aria-label={`Eintrag „${entry.label}“ löschen`}
                  className="rounded p-1 text-app-text-muted hover:bg-app-surface-hover hover:text-status-error"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
