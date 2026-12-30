import { useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import type { ValidationIssue } from '../types/validation'
import {
  getOkIssues,
  getOverriddenIssues,
  getUnacknowledgedIssues,
} from '../validation/engine'

interface ValidationDrawerProps {
  isOpen: boolean
  issues: ValidationIssue[]
  onClose: () => void
  onAcceptAsHouseRule: (issue: ValidationIssue, reason: string) => void
}

/**
 * Dialog/Drawer für das 4-Stufen-Ampelsystem.
 * Listet alle offenen WARNING- und VIOLATION-Meldungen und erlaubt
 * deren Quittierung als Hausregel inkl. Begründung.
 */
export function ValidationDrawer({
  isOpen,
  issues,
  onClose,
  onAcceptAsHouseRule,
}: ValidationDrawerProps) {
  const [expandedIssueId, setExpandedIssueId] = useState<string | null>(null)
  const [reasonDraft, setReasonDraft] = useState('')
  const [showDetails, setShowDetails] = useState(false)

  if (!isOpen) return null

  const openIssues = getUnacknowledgedIssues(issues)
  const overriddenIssues = getOverriddenIssues(issues)
  const okIssues = getOkIssues(issues)

  function handleOpenAccept(issueId: string) {
    setExpandedIssueId(issueId)
    setReasonDraft('')
  }

  function handleConfirm(issue: ValidationIssue) {
    const cleaned = reasonDraft.trim() || 'SL-Entscheid / Hausregel am Tisch'
    onAcceptAsHouseRule(issue, cleaned)
    setExpandedIssueId(null)
    setReasonDraft('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="validation-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="wireframe-card flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden">
        {/* Kopfbereich */}
        <div className="flex items-center justify-between gap-2 border-b border-app-border bg-app-surface-muted px-4 py-3">
          <div>
            <h2 id="validation-drawer-title" className="text-base font-semibold text-app-text">
              Validierungs-Prüfung (Soft Validation)
            </h2>
            <p className="text-xs text-app-text-muted">
              Die App blockiert nichts. Verstöße können mit Begründung als Hausregel akzeptiert
              werden.
            </p>
          </div>
          <button
            id="validation-drawer-close"
            type="button"
            onClick={onClose}
            aria-label="Validierungs-Dialog schließen"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Inhalt */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {openIssues.length === 0 ? (
            <div className="flex items-center gap-3 rounded border border-status-ok/50 bg-status-ok-bg px-3.5 py-4 text-sm text-status-ok">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-semibold">Keine offenen Warnungen oder Verstöße</div>
                <div className="text-xs text-app-text-muted">
                  Alle aktiven Prüfungen sind im grünen Bereich oder als Hausregel quittiert.
                </div>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5" aria-label="Offene Warnungen und Verstöße">
              {openIssues.map((issue) => {
                const isViolation = issue.severity === 'VIOLATION'
                const isExpanded = expandedIssueId === issue.id

                return (
                  <li
                    key={issue.id}
                    className={`rounded border p-3 ${
                      isViolation
                        ? 'border-status-error/70 bg-status-error-bg/80'
                        : 'border-status-warn/70 bg-status-warn-bg/80'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {isViolation ? (
                        <ShieldAlert
                          className="mt-0.5 h-4 w-4 shrink-0 text-status-error"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-status-warn"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-app-text">
                            {issue.title}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              isViolation
                                ? 'border-status-error/60 text-status-error'
                                : 'border-status-warn/60 text-status-warn'
                            }`}
                          >
                            {isViolation ? 'VIOLATION' : 'WARNING'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-app-text/90">
                          {issue.message}
                        </p>
                        <div className="mt-1.5 font-mono text-[11px] text-app-text-muted">
                          Regel: {issue.ruleId}
                          {issue.targetId ? ` · Ziel: ${issue.targetId}` : ''}
                        </div>

                        {!isExpanded ? (
                          <div className="mt-2.5">
                            <button
                              id={`validation-accept-open-${issue.id}`}
                              type="button"
                              onClick={() => handleOpenAccept(issue.id)}
                              className="inline-flex items-center gap-1.5 rounded border border-app-accent bg-app-surface px-2.5 py-1.5 text-xs font-medium text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Als Hausregel akzeptieren
                            </button>
                          </div>
                        ) : (
                          <div className="mt-2.5 flex flex-col gap-2 rounded border border-app-border bg-app-bg p-2.5">
                            <label
                              htmlFor={`validation-reason-${issue.id}`}
                              className="text-xs font-medium text-app-text-muted"
                            >
                              Kurze Begründung / SL-Entscheid
                            </label>
                            <input
                              id={`validation-reason-${issue.id}`}
                              type="text"
                              autoFocus
                              value={reasonDraft}
                              onChange={(e) => setReasonDraft(e.target.value)}
                              placeholder="z. B. Durch Run-Belohnung temporär erlaubt"
                              className="rounded border border-app-border bg-app-surface-muted px-2.5 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleConfirm(issue)
                                }
                              }}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                id={`validation-accept-cancel-${issue.id}`}
                                type="button"
                                onClick={() => setExpandedIssueId(null)}
                                className="rounded border border-app-border px-2.5 py-1 text-xs text-app-text-muted hover:text-app-text"
                              >
                                Abbrechen
                              </button>
                              <button
                                id={`validation-accept-confirm-${issue.id}`}
                                type="button"
                                onClick={() => handleConfirm(issue)}
                                className="rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
                              >
                                Bestätigen & quittieren
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {/* Zusammenfassung für OK & OVERRIDDEN */}
          <div className="border-t border-app-border-subtle pt-2">
            <button
              id="validation-toggle-summary"
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="flex w-full items-center justify-between rounded px-2 py-1.5 text-xs font-medium text-app-text-muted hover:bg-app-surface-hover hover:text-app-text"
            >
              <span>
                Weitere Prüfungen: {okIssues.length} OK · {overriddenIssues.length} Quittiert
              </span>
              {showDetails ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {showDetails && (
              <div className="mt-2 flex flex-col gap-1.5 px-1">
                {overriddenIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-start justify-between gap-2 rounded border border-status-override/50 bg-status-override-bg px-2.5 py-1.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-status-override">OVERRIDDEN</span>{' '}
                      <span className="text-app-text">{issue.title}</span>
                      {issue.override?.reason && (
                        <div className="text-[11px] text-app-text-muted">
                          Begründung: {issue.override.reason}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {okIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-center gap-2 rounded border border-app-border-subtle bg-app-surface-muted px-2.5 py-1.5 text-xs text-app-text-muted"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-status-ok" aria-hidden="true" />
                    <span className="text-app-text">{issue.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
