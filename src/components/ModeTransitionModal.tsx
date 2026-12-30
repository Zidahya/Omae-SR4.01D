import { Flag, RotateCcw, X } from 'lucide-react'
import type { Character } from '../types/character'
import { formatDateTime, formatNuyen } from '../utils/format'

interface ModeTransitionModalProps {
  isOpen: boolean
  character: Character
  onClose: () => void
  onStartCareer: () => void
  onReturnToCreation: () => void
}

/**
 * Bewusster Übergang/Snapshot-Dialog zwischen CREATION und CAREER.
 */
export function ModeTransitionModal({
  isOpen,
  character,
  onClose,
  onStartCareer,
  onReturnToCreation,
}: ModeTransitionModalProps) {
  if (!isOpen) return null

  const isCreation = character.mode === 'CREATION'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mode-transition-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="wireframe-card w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between border-b border-app-border bg-app-surface-muted px-4 py-3">
          <h2 id="mode-transition-title" className="text-base font-semibold text-app-text">
            {isCreation ? 'Karriere starten (Snapshot)' : 'Karriere-Status & Snapshot'}
          </h2>
          <button
            id="mode-modal-close"
            type="button"
            onClick={onClose}
            aria-label="Dialog schließen"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:border-app-accent hover:text-app-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4 text-sm">
          {isCreation ? (
            <>
              <p className="text-app-text/90">
                Mit dem Übergang von <strong className="text-app-text">CREATION</strong> nach{' '}
                <strong className="text-app-accent">CAREER</strong> wird ein Snapshot deiner
                Startwerte gespeichert und ein Meilenstein im Transaktions-Logbuch angelegt.
              </p>
              <div className="wireframe-inset grid grid-cols-3 gap-2 p-2.5 text-center">
                <div>
                  <div className="text-[11px] text-app-text-muted">Karma</div>
                  <div className="tabular-nums font-semibold text-app-text">
                    {character.vitals.karma}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-app-text-muted">Nuyen</div>
                  <div className="tabular-nums font-semibold text-app-text">
                    {formatNuyen(character.vitals.nuyen)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-app-text-muted">Edge max</div>
                  <div className="tabular-nums font-semibold text-app-text">
                    {character.vitals.edgeMax}
                  </div>
                </div>
              </div>
              <p className="text-xs text-app-text-muted">
                Spätere BP-Buchungen werden im Karrieremodus automatisch als Warnung markiert
                (jederzeit als Hausregel akzeptierbar).
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  id="mode-modal-cancel"
                  type="button"
                  onClick={onClose}
                  className="rounded border border-app-border px-3 py-1.5 text-xs font-medium text-app-text-muted hover:text-app-text"
                >
                  Abbrechen
                </button>
                <button
                  id="mode-modal-confirm-career"
                  type="button"
                  onClick={() => {
                    onStartCareer()
                    onClose()
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Karriere starten
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-app-text/90">
                <strong className="text-app-text">{character.meta.name}</strong> befindet sich im{' '}
                <strong className="text-app-accent">CAREER</strong>-Modus.
              </p>
              {character.careerSnapshot && (
                <div className="wireframe-inset flex flex-col gap-2 p-3 text-xs">
                  <div className="text-app-text-muted">
                    Snapshot vom {formatDateTime(character.careerSnapshot.transitionedAt)}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-app-text-muted">Start-Karma</div>
                      <div className="tabular-nums text-sm font-semibold text-app-text">
                        {character.careerSnapshot.karmaAtStart}
                      </div>
                    </div>
                    <div>
                      <div className="text-app-text-muted">Start-Nuyen</div>
                      <div className="tabular-nums text-sm font-semibold text-app-text">
                        {formatNuyen(character.careerSnapshot.nuyenAtStart)}
                      </div>
                    </div>
                    <div>
                      <div className="text-app-text-muted">Edge max</div>
                      <div className="tabular-nums text-sm font-semibold text-app-text">
                        {character.careerSnapshot.edgeMaxAtStart}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div className="flex justify-between gap-2 pt-1">
                <button
                  id="mode-modal-return-creation"
                  type="button"
                  onClick={() => {
                    onReturnToCreation()
                    onClose()
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-app-border px-3 py-1.5 text-xs font-medium text-app-text-muted hover:border-status-warn hover:text-status-warn"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Zurück zu CREATION
                </button>
                <button
                  id="mode-modal-ok"
                  type="button"
                  onClick={onClose}
                  className="rounded border border-app-accent bg-app-accent-soft px-3 py-1.5 text-xs font-medium text-app-accent"
                >
                  Schließen
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
