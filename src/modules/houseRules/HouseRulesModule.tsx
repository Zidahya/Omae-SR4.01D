import { useState } from 'react'
import { Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import type { SourceReference } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId, formatDateTime } from '../../utils/format'

interface TableHouseRule {
  id: string
  title: string
  note: string
  sourceRef?: SourceReference
  createdAt: string
}

interface HouseRulesModuleData {
  tableRules?: TableHouseRule[]
}

function readTableRules(modulesData: Record<string, unknown>): TableHouseRule[] {
  const raw = modulesData.house_rules
  if (!raw || typeof raw !== 'object') return []
  const data = raw as HouseRulesModuleData
  return Array.isArray(data.tableRules) ? data.tableRules : []
}

/**
 * Starter-Modul `house_rules`:
 * 1. Zeigt alle quittierten Validation-Overrides mit sofortigem Widerruf.
 * 2. Demonstriert modulspezifische Speicherung unter `modulesData.house_rules`
 *    für freie Tischregeln mit optionalem Quellenverweis (Buch/Seite).
 */
export function HouseRulesModule({
  character,
  onUpdateCharacter,
  validationIssues,
}: SheetModuleProps) {
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [book, setBook] = useState('')
  const [page, setPage] = useState('')

  const tableRules = readTableRules(character.modulesData)

  function handleRevokeOverride(overrideId: string) {
    onUpdateCharacter({
      ...character,
      validationOverrides: character.validationOverrides.filter(
        (entry) => entry.id !== overrideId,
      ),
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function handleAddTableRule(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) return

    const trimmedBook = book.trim()
    const trimmedPage = page.trim()
    const newRule: TableHouseRule = {
      id: createId('rule'),
      title: title.trim(),
      note: note.trim(),
      sourceRef:
        trimmedBook || trimmedPage
          ? { book: trimmedBook || undefined, page: trimmedPage || undefined }
          : undefined,
      createdAt: new Date().toISOString(),
    }

    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        house_rules: {
          tableRules: [newRule, ...tableRules],
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })

    setTitle('')
    setNote('')
    setBook('')
    setPage('')
  }

  function handleDeleteTableRule(ruleId: string) {
    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        house_rules: {
          tableRules: tableRules.filter((rule) => rule.id !== ruleId),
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
      {/* Bereich 1: Quittierte Validierungs-Ausnahmen */}
      <section className="flex flex-col gap-2" aria-labelledby="house-rules-overrides-heading">
        <div className="flex items-center justify-between">
          <h3
            id="house-rules-overrides-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Quittierte Ausnahmen ({character.validationOverrides.length})
          </h3>
        </div>

        {character.validationOverrides.length === 0 ? (
          <div className="wireframe-inset flex items-center gap-2.5 px-3 py-4 text-sm text-app-text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-status-override" aria-hidden="true" />
            <span>
              Keine aktiven Regel-Overrides. Verstöße können über das Ampel-Badge als Hausregel
              akzeptiert werden.
            </span>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {character.validationOverrides.map((override) => {
              const matchedIssue = validationIssues.find(
                (issue) =>
                  issue.ruleId === override.ruleId &&
                  (issue.targetId ?? undefined) === (override.targetId ?? undefined) &&
                  issue.severity === 'OVERRIDDEN',
              )

              return (
                <li
                  key={override.id}
                  className="wireframe-inset flex flex-col gap-2 px-3 py-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-status-override">
                          {override.ruleId}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            matchedIssue
                              ? 'border-status-override/60 bg-status-override-bg text-status-override'
                              : 'border-app-border-subtle bg-app-bg text-app-text-muted'
                          }`}
                        >
                          {matchedIssue ? 'Aktiv greifend' : 'Hinterlegt'}
                        </span>
                      </div>
                      {override.targetId && (
                        <div className="mt-0.5 font-mono text-[11px] text-app-text-muted">
                          Ziel-ID: {override.targetId}
                        </div>
                      )}
                    </div>

                    <button
                      id={`house-rule-revoke-${override.id}`}
                      type="button"
                      onClick={() => handleRevokeOverride(override.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-app-border bg-app-surface px-2 py-1 text-xs font-medium text-app-text transition-colors hover:border-status-error hover:text-status-error"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Widerrufen
                    </button>
                  </div>

                  <p className="break-words text-sm text-app-text">{override.reason}</p>

                  <div className="text-[11px] text-app-text-muted">
                    Quittiert am {formatDateTime(override.createdAt)}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Bereich 2: Freie Tischregeln in modulesData.house_rules */}
      <section className="flex flex-col gap-2 border-t border-app-border-subtle pt-3" aria-labelledby="house-rules-table-heading">
        <h3
          id="house-rules-table-heading"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Eigene Tischregeln ({tableRules.length})
        </h3>

        <form onSubmit={handleAddTableRule} className="wireframe-inset flex flex-col gap-2 p-2.5">
          <input
            id="house-rules-new-title"
            type="text"
            required
            placeholder="Kurztitel der Tischregel (z. B. Edge-Regeneration pro Run)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
          />
          <textarea
            id="house-rules-new-note"
            rows={2}
            placeholder="Eigene Notiz oder SL-Entscheid (keine geschützten Regeltexte erforderlich)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              id="house-rules-new-book"
              type="text"
              placeholder="Buch (optional)"
              value={book}
              onChange={(e) => setBook(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
            <input
              id="house-rules-new-page"
              type="text"
              placeholder="Seite (optional)"
              value={page}
              onChange={(e) => setPage(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
          </div>
          <div className="flex justify-end">
            <button
              id="house-rules-add-submit"
              type="submit"
              className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Regel notieren
            </button>
          </div>
        </form>

        {tableRules.length > 0 && (
          <ul className="flex flex-col gap-2">
            {tableRules.map((rule) => (
              <li
                key={rule.id}
                className="wireframe-inset flex items-start justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="break-words text-sm font-medium text-app-text">{rule.title}</div>
                  {rule.note && (
                    <p className="mt-0.5 break-words text-xs text-app-text-muted">{rule.note}</p>
                  )}
                  {(rule.sourceRef?.book || rule.sourceRef?.page) && (
                    <div className="mt-1 text-[11px] text-app-text-muted">
                      Quelle:{' '}
                      {[rule.sourceRef.book, rule.sourceRef.page ? `S. ${rule.sourceRef.page}` : '']
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                </div>
                <button
                  id={`house-rule-delete-${rule.id}`}
                  type="button"
                  onClick={() => handleDeleteTableRule(rule.id)}
                  aria-label={`Tischregel „${rule.title}“ löschen`}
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
