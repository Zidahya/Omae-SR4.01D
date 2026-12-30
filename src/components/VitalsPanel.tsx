import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  Flag,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import type { Character } from '../types/character'
import type { ValidationIssue } from '../types/validation'
import {
  getBadgeSeverity,
  getUnacknowledgedIssues,
} from '../validation/engine'
import {
  calculateTotalWoundModifier,
  calculateTrackWoundModifier,
  formatWoundModifier,
} from '../utils/vitals'
import { formatNuyen } from '../utils/format'
import { QuickPoolsCard } from './QuickPoolsCard'

interface VitalsPanelProps {
  character: Character
  validationIssues: ValidationIssue[]
  onUpdateCharacter: (updated: Character) => void
  onOpenValidationDrawer: () => void
  onOpenQuickTransaction: () => void
  onOpenModeModal: () => void
}

interface ConditionTrackProps {
  idPrefix: string
  label: string
  damage: number
  max: number
  accentTone: 'physical' | 'stun'
  onChangeDamage: (next: number) => void
  onChangeMax: (nextMax: number) => void
}

function ConditionTrack({
  idPrefix,
  label,
  damage,
  max,
  accentTone,
  onChangeDamage,
  onChangeMax,
}: ConditionTrackProps) {
  const safeMax = Math.max(1, max)
  const modifier = calculateTrackWoundModifier(damage)
  const isOverflow = damage > safeMax
  const boxes = Array.from({ length: safeMax }, (_, idx) => idx + 1)

  const filledClass =
    accentTone === 'physical'
      ? 'border-status-error bg-status-error/85 text-[#13171b] font-semibold'
      : 'border-app-accent bg-app-accent/85 text-app-accent-ink font-semibold'

  return (
    <div className="wireframe-inset flex flex-col gap-2 p-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-semibold uppercase tracking-wide text-app-text">
          {label}
        </span>
        <span
          id={`${idPrefix}-modifier`}
          className={`tabular-nums rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
            modifier < 0
              ? 'border-status-warn/70 bg-status-warn-bg text-status-warn'
              : 'border-app-border-subtle bg-app-bg text-app-text-muted'
          }`}
        >
          {formatWoundModifier(modifier)}
        </span>
      </div>

      {/* 3-Spalten-Raster: Jede volle Zeile entspricht -1 Wundmodifikator */}
      <div
        className="grid grid-cols-3 gap-1.5"
        role="group"
        aria-label={`${label} Zustandsmonitor`}
      >
        {boxes.map((boxNumber) => {
          const filled = boxNumber <= damage
          const showsThreshold = boxNumber % 3 === 0
          const thresholdValue = -(boxNumber / 3)
          return (
            <button
              key={boxNumber}
              id={`${idPrefix}-box-${boxNumber}`}
              type="button"
              onClick={() => onChangeDamage(damage === boxNumber ? boxNumber - 1 : boxNumber)}
              aria-pressed={filled}
              aria-label={`${label} Kästchen ${boxNumber}${showsThreshold ? ` (Modifikator ${thresholdValue})` : ''}`}
              className={`tabular-nums flex h-9 items-center justify-center rounded border text-xs transition-colors ${
                filled
                  ? filledClass
                  : 'border-app-border bg-app-bg text-app-text-muted hover:border-app-accent hover:text-app-text'
              }`}
            >
              {showsThreshold ? thresholdValue : filled ? '×' : ''}
            </button>
          )
        })}
      </div>

      {/* Kompakte Zähler & Überlauf-Steuerung (Soft-Validation-freundlich) */}
      <div className="flex items-center justify-between gap-1 pt-0.5 text-[11px]">
        <span
          id={`${idPrefix}-count`}
          className={`tabular-nums font-medium ${isOverflow ? 'text-status-warn' : 'text-app-text-muted'}`}
        >
          {damage} / {safeMax}
        </span>
        <div className="flex items-center gap-1">
          <button
            id={`${idPrefix}-dec`}
            type="button"
            onClick={() => onChangeDamage(Math.max(0, damage - 1))}
            aria-label={`${label} Schaden verringern`}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border bg-app-surface text-app-text hover:border-app-accent"
          >
            <Minus className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            id={`${idPrefix}-inc`}
            type="button"
            onClick={() => onChangeDamage(damage + 1)}
            aria-label={`${label} Schaden erhöhen`}
            title="Schaden erhöhen (Überlauf über Maximum möglich)"
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border bg-app-surface text-app-text hover:border-app-accent"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            id={`${idPrefix}-reset`}
            type="button"
            onClick={() => onChangeDamage(0)}
            title={`${label} auf 0 zurücksetzen`}
            className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-1 text-[10px] text-app-text-muted hover:border-app-accent hover:text-app-text"
          >
            0
          </button>
        </div>
      </div>

      {/* Max-Kästchen anpassbar */}
      <div className="flex items-center justify-between border-t border-app-border-subtle/70 pt-1.5 text-[11px] text-app-text-muted">
        <label htmlFor={`${idPrefix}-max`}>Max. Kästchen</label>
        <input
          id={`${idPrefix}-max`}
          type="number"
          min={3}
          max={24}
          value={safeMax}
          onChange={(e) => {
            const parsed = Number(e.target.value)
            if (Number.isFinite(parsed)) {
              onChangeMax(Math.max(3, Math.min(24, Math.floor(parsed))))
            }
          }}
          className="tabular-nums w-12 rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-center text-[11px] text-app-text"
        />
      </div>
    </div>
  )
}

/**
 * Fixiertes Core-Vitalwerte-Panel (Spalte 1 auf Tablet/Desktop >= 1024px).
 */
export function VitalsPanel({
  character,
  validationIssues,
  onUpdateCharacter,
  onOpenValidationDrawer,
  onOpenQuickTransaction,
  onOpenModeModal,
}: VitalsPanelProps) {
  const [editingMeta, setEditingMeta] = useState(false)
  const [nameDraft, setNameDraft] = useState(character.meta.name)
  const [metatypeDraft, setMetatypeDraft] = useState(character.meta.metatype)
  const [archetypeDraft, setArchetypeDraft] = useState(character.meta.archetype)

  const openIssues = getUnacknowledgedIssues(validationIssues)
  const violationCount = openIssues.filter((i) => i.severity === 'VIOLATION').length
  const warningCount = openIssues.filter((i) => i.severity === 'WARNING').length
  const badgeSeverity = getBadgeSeverity(validationIssues)

  const totalWoundMod = calculateTotalWoundModifier(
    character.vitals.physicalDamage,
    character.vitals.stunDamage,
  )

  function updateVitals(patch: Partial<Character['vitals']>) {
    onUpdateCharacter({
      ...character,
      vitals: {
        ...character.vitals,
        ...patch,
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function startEditingMeta() {
    setNameDraft(character.meta.name)
    setMetatypeDraft(character.meta.metatype)
    setArchetypeDraft(character.meta.archetype)
    setEditingMeta(true)
  }

  function saveMeta(event: React.FormEvent) {
    event.preventDefault()
    onUpdateCharacter({
      ...character,
      meta: {
        ...character.meta,
        name: nameDraft.trim() || 'Unbenannter Runner',
        metatype: metatypeDraft.trim() || 'Mensch',
        archetype: archetypeDraft.trim(),
        updatedAt: new Date().toISOString(),
      },
    })
    setEditingMeta(false)
  }

  const badgeStyles =
    badgeSeverity === 'VIOLATION'
      ? 'border-status-error bg-status-error-bg text-status-error hover:bg-status-error/20'
      : badgeSeverity === 'WARNING'
        ? 'border-status-warn bg-status-warn-bg text-status-warn hover:bg-status-warn/20'
        : 'border-status-ok/70 bg-status-ok-bg text-status-ok hover:bg-status-ok/20'

  const maxPipRender = Math.max(character.vitals.edgeMax, character.vitals.edgeCurrent, 0)
  const edgePips = Array.from({ length: Math.min(maxPipRender, 14) }, (_, idx) => idx + 1)

  return (
    <aside
      id="vitals-panel"
      aria-label="Core-Vitalwerte"
      className="flex flex-col gap-3 lg:sticky lg:top-[4.25rem] lg:max-h-[calc(100dvh-5.25rem)] lg:overflow-y-auto lg:pr-1"
    >
      {/* 1. Charakter-Kopf & Status */}
      <section className="wireframe-card flex flex-col gap-2.5 p-3">
        {!editingMeta ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="vitals-char-name"
                  className="truncate text-lg font-semibold leading-tight text-app-text"
                >
                  {character.meta.name}
                </h2>
                <div className="mt-0.5 text-xs text-app-text-muted">
                  <span id="vitals-char-metatype">{character.meta.metatype || '—'}</span>
                  {character.meta.archetype && (
                    <>
                      {' · '}
                      <span id="vitals-char-archetype">{character.meta.archetype}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                id="vitals-edit-meta"
                type="button"
                onClick={startEditingMeta}
                aria-label="Charakter-Stammdaten bearbeiten"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface-muted text-app-text-muted hover:border-app-accent hover:text-app-accent"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-border-subtle pt-2">
              <span
                id="vitals-mode-badge"
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wider ${
                  character.mode === 'CAREER'
                    ? 'border-app-accent bg-app-accent-soft text-app-accent'
                    : 'border-app-border bg-app-surface-muted text-app-text'
                }`}
              >
                {character.mode}
              </span>

              <button
                id="vitals-mode-action"
                type="button"
                onClick={onOpenModeModal}
                className="inline-flex items-center gap-1 rounded border border-app-border-subtle bg-app-surface-muted px-2 py-1 text-xs font-medium text-app-text-muted transition-colors hover:border-app-accent hover:text-app-accent"
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
                {character.mode === 'CREATION' ? 'Karriere starten' : 'Snapshot'}
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={saveMeta} className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Name / Streetname
              <input
                id="vitals-edit-name"
                type="text"
                required
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Metatyp
                <input
                  id="vitals-edit-metatype"
                  type="text"
                  value={metatypeDraft}
                  onChange={(e) => setMetatypeDraft(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Archetyp
                <input
                  id="vitals-edit-archetype"
                  type="text"
                  value={archetypeDraft}
                  onChange={(e) => setArchetypeDraft(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                id="vitals-edit-cancel"
                type="button"
                onClick={() => setEditingMeta(false)}
                className="rounded border border-app-border px-2.5 py-1 text-xs text-app-text-muted hover:text-app-text"
              >
                Abbrechen
              </button>
              <button
                id="vitals-edit-save"
                type="submit"
                className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Speichern
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Ampel-Validierungs-Badge (zeigt NUR unquittierte Warnungen/Verstöße) */}
      <button
        id="vitals-ampel-badge"
        type="button"
        onClick={onOpenValidationDrawer}
        className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left transition-colors ${badgeStyles}`}
      >
        <div className="flex items-center gap-2.5">
          {badgeSeverity === 'VIOLATION' ? (
            <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : badgeSeverity === 'WARNING' ? (
            <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div className="leading-tight">
            <div className="text-xs font-semibold uppercase tracking-wider">
              {badgeSeverity === 'OK'
                ? 'Validierung: OK'
                : badgeSeverity === 'WARNING'
                  ? 'Validierung: Warnung'
                  : 'Validierung: Verstoß'}
            </div>
            <div className="tabular-nums text-[11px] opacity-90">
              {openIssues.length === 0
                ? 'Keine offenen Meldungen'
                : `${violationCount} Verstoß · ${warningCount} Warnung`}
            </div>
          </div>
        </div>
        <span className="tabular-nums rounded border border-current/40 px-2 py-0.5 text-xs font-semibold">
          {openIssues.length}
        </span>
      </button>

      {/* 3. Edge-Tracker (große Touch-Buttons, ohne harte Sperre über Edge max) */}
      <section className="wireframe-card flex flex-col gap-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-app-text-muted">
            Edge
          </h3>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] text-app-text-muted">
              Max
              <input
                id="vitals-edge-max"
                type="number"
                min={0}
                max={12}
                value={character.vitals.edgeMax}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  if (Number.isFinite(val)) {
                    updateVitals({ edgeMax: Math.max(0, Math.min(12, Math.floor(val))) })
                  }
                }}
                className="tabular-nums w-11 rounded border border-app-border-subtle bg-app-surface-muted px-1 py-0.5 text-center text-xs text-app-text"
              />
            </label>
            <button
              id="vitals-edge-refresh"
              type="button"
              onClick={() => updateVitals({ edgeCurrent: character.vitals.edgeMax })}
              title="Edge auf Maximum auffüllen"
              className="inline-flex h-7 items-center gap-1 rounded border border-app-border-subtle bg-app-surface-muted px-2 text-[11px] text-app-text-muted hover:border-app-accent hover:text-app-accent"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Max
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            id="vitals-edge-dec"
            type="button"
            onClick={() =>
              updateVitals({ edgeCurrent: Math.max(0, character.vitals.edgeCurrent - 1) })
            }
            aria-label="Aktuelles Edge verringern"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-app-border bg-app-surface-muted text-app-text transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="text-center">
            <div
              id="vitals-edge-display"
              className={`tabular-nums text-2xl font-semibold leading-none ${
                character.vitals.edgeCurrent > character.vitals.edgeMax
                  ? 'text-status-error'
                  : 'text-app-text'
              }`}
            >
              {character.vitals.edgeCurrent}{' '}
              <span className="text-base font-normal text-app-text-muted">
                / {character.vitals.edgeMax}
              </span>
            </div>
            {character.vitals.edgeCurrent > character.vitals.edgeMax && (
              <div className="mt-1 text-[10px] font-medium text-status-error">
                Über Maximum
              </div>
            )}
          </div>

          <button
            id="vitals-edge-inc"
            type="button"
            onClick={() =>
              updateVitals({
                // Bewusst nicht bei edgeMax begrenzt, damit Soft-Validation getestet werden kann.
                edgeCurrent: Math.min(
                  character.vitals.edgeMax + 5,
                  character.vitals.edgeCurrent + 1,
                ),
              })
            }
            aria-label="Aktuelles Edge erhöhen"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-app-border bg-app-surface-muted text-app-text transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Visuelle Edge-Punkte */}
        {edgePips.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5 pt-0.5" aria-hidden="true">
            {edgePips.map((pip) => {
              const active = pip <= character.vitals.edgeCurrent
              const exceedsMax = pip > character.vitals.edgeMax
              return (
                <span
                  key={pip}
                  className={`h-2.5 w-2.5 rounded-full border ${
                    active
                      ? exceedsMax
                        ? 'border-status-error bg-status-error'
                        : 'border-app-accent bg-app-accent'
                      : 'border-app-border bg-app-bg'
                  }`}
                />
              )
            })}
          </div>
        )}
      </section>

      {/* 4. Karma & Nuyen + Transaktions-Schnellbutton */}
      <section className="wireframe-card flex flex-col gap-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-app-text-muted">
            Konten
          </h3>
          <button
            id="vitals-quick-tx-open"
            type="button"
            onClick={onOpenQuickTransaction}
            className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent-soft px-2.5 py-1 text-xs font-medium text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Buchung
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="wireframe-inset px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-app-text-muted">
              Karma
            </div>
            <div
              id="vitals-karma-display"
              className={`tabular-nums mt-0.5 text-xl font-semibold ${
                character.vitals.karma < 0 ? 'text-status-error' : 'text-app-text'
              }`}
            >
              {character.vitals.karma}
            </div>
          </div>

          <div className="wireframe-inset px-2.5 py-2">
            <div className="text-[11px] uppercase tracking-wider text-app-text-muted">
              Nuyen
            </div>
            <div
              id="vitals-nuyen-display"
              className={`tabular-nums mt-0.5 text-lg font-semibold leading-7 ${
                character.vitals.nuyen < 0 ? 'text-status-warn' : 'text-app-text'
              }`}
            >
              {formatNuyen(character.vitals.nuyen)}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Zustandsmonitor: Körperlich & Geistig + Gesamt-Wundmodifikator */}
      <section className="wireframe-card flex flex-col gap-2.5 p-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-app-text-muted">
            Zustandsmonitor
          </h3>
          <span
            id="vitals-total-wound-mod"
            className={`tabular-nums rounded border px-2 py-0.5 text-xs font-semibold ${
              totalWoundMod < 0
                ? 'border-status-warn bg-status-warn-bg text-status-warn'
                : 'border-app-border-subtle bg-app-surface-muted text-app-text-muted'
            }`}
          >
            Modifikator: {formatWoundModifier(totalWoundMod)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ConditionTrack
            idPrefix="vitals-physical"
            label="Körperlich"
            damage={character.vitals.physicalDamage}
            max={character.vitals.physicalMax}
            accentTone="physical"
            onChangeDamage={(next) => updateVitals({ physicalDamage: next })}
            onChangeMax={(nextMax) => updateVitals({ physicalMax: nextMax })}
          />
          <ConditionTrack
            idPrefix="vitals-stun"
            label="Geistig"
            damage={character.vitals.stunDamage}
            max={character.vitals.stunMax}
            accentTone="stun"
            onChangeDamage={(next) => updateVitals({ stunDamage: next })}
            onChangeMax={(nextMax) => updateVitals({ stunMax: nextMax })}
          />
        </div>
      </section>

      {/* 6. Schnellzugriff-Würfelpools */}
      <QuickPoolsCard
        quickPools={character.quickPools ?? []}
        totalWoundModifier={totalWoundMod}
        onChangePools={(nextPools) =>
          onUpdateCharacter({
            ...character,
            quickPools: nextPools,
            meta: {
              ...character.meta,
              updatedAt: new Date().toISOString(),
            },
          })
        }
      />
    </aside>
  )
}
