import { useMemo, useState } from 'react'
import { Check, Edit3, Flame, Minus, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import {
  ASTRAL_STATUS_OPTIONS,
  calculateSummoningMetrics,
  clampSpiritServices,
  getSummoningData,
  type SpiritItem,
  type SummoningModuleData,
} from './model'

/**
 * Modul `summoning` (Bereich Magie):
 * - Kompakte Kennzahlen-Leiste: BESCHWÖREN, BINDEN, ENTZUG, GEISTER-ANZAHL
 * - Getrennte Sektionen: Aktive Geister (beschworen) & Gebundene Geister
 * - Großer `-`/`+` Dienst-Zähler je Geist-Karte
 * - Zwei Buttons am unteren Rand: `+ Geist beschwören` & `+ Geist binden`
 */
export function SummoningModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const data = useMemo(() => getSummoningData(character), [character])
  const metrics = useMemo(
    () => calculateSummoningMetrics(character, data),
    [character, data],
  )

  const activeSpirits = useMemo(
    () => data.spirits.filter((s) => !s.isBound),
    [data.spirits],
  )
  const boundSpirits = useMemo(
    () => data.spirits.filter((s) => s.isBound),
    [data.spirits],
  )

  // Formular zum Anlegen (null = geschlossen)
  const [formMode, setFormMode] = useState<'summon' | 'bind' | null>(null)
  const [formName, setFormName] = useState('')
  const [formForce, setFormForce] = useState('4')
  const [formServices, setFormServices] = useState('2')
  const [formStatus, setFormStatus] = useState('Astral präsent')
  const [formPowers, setFormPowers] = useState('')
  const [formNotes, setFormNotes] = useState('')

  // Inline-Edit für bestehenden Geist
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editForce, setEditForce] = useState('4')
  const [editServicesMax, setEditServicesMax] = useState('2')
  const [editStatus, setEditStatus] = useState('Astral präsent')
  const [editPowers, setEditPowers] = useState('')
  const [editNotes, setEditNotes] = useState('')

  function commitData(next: SummoningModuleData) {
    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        summoning: next,
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function stepMetric(
    key: 'summoningPool' | 'bindingPool' | 'drainPool',
    currentValue: number,
    delta: -1 | 1,
  ) {
    const nextValue = Math.max(0, currentValue + delta)
    commitData({
      ...data,
      [key]: nextValue,
    })
  }

  function resetMetricOverrides() {
    commitData({ spirits: data.spirits })
  }

  const hasMetricOverrides =
    data.summoningPool !== undefined ||
    data.bindingPool !== undefined ||
    data.drainPool !== undefined

  function openCreateForm(mode: 'summon' | 'bind') {
    setFormMode(mode)
    setFormName('')
    setFormForce('4')
    setFormServices(mode === 'bind' ? '3' : '2')
    setFormStatus(mode === 'bind' ? 'Auf Abruf' : 'Astral präsent')
    setFormPowers('')
    setFormNotes('')
  }

  function handleCreateSpirit(event: React.FormEvent) {
    event.preventDefault()
    if (!formMode || !formName.trim()) return

    const parsedForce = Number(formForce)
    const force = Number.isFinite(parsedForce) ? Math.max(1, Math.floor(parsedForce)) : 1
    const parsedServices = Number(formServices)
    const { servicesRemaining, servicesMax } = clampSpiritServices(
      parsedServices,
      parsedServices,
    )
    const isBound = formMode === 'bind'

    const newSpirit: SpiritItem = {
      id: createId('spi'),
      nameOrType: formName.trim(),
      force,
      servicesRemaining,
      servicesMax,
      isBound,
      astralStatus: formStatus.trim() || (isBound ? 'Auf Abruf' : 'Astral präsent'),
      ...(formPowers.trim() ? { powers: formPowers.trim() } : {}),
      ...(formNotes.trim() ? { notes: formNotes.trim() } : {}),
    }

    commitData({
      ...data,
      spirits: [...data.spirits, newSpirit],
    })
    setFormMode(null)
  }

  function stepServices(spirit: SpiritItem, delta: -1 | 1) {
    const clamped = clampSpiritServices(
      spirit.servicesRemaining + delta,
      spirit.servicesMax,
    )
    commitData({
      ...data,
      spirits: data.spirits.map((item) =>
        item.id === spirit.id
          ? {
              ...item,
              servicesRemaining: clamped.servicesRemaining,
              servicesMax: clamped.servicesMax,
            }
          : item,
      ),
    })
  }

  function cycleAstralStatus(spirit: SpiritItem) {
    const currentIndex = ASTRAL_STATUS_OPTIONS.indexOf(spirit.astralStatus)
    const nextStatus =
      ASTRAL_STATUS_OPTIONS[(currentIndex + 1) % ASTRAL_STATUS_OPTIONS.length]
    commitData({
      ...data,
      spirits: data.spirits.map((item) =>
        item.id === spirit.id ? { ...item, astralStatus: nextStatus } : item,
      ),
    })
  }

  function toggleBound(spirit: SpiritItem) {
    const nextBound = !spirit.isBound
    commitData({
      ...data,
      spirits: data.spirits.map((item) =>
        item.id === spirit.id
          ? {
              ...item,
              isBound: nextBound,
              astralStatus: nextBound ? 'Auf Abruf' : 'Astral präsent',
            }
          : item,
      ),
    })
  }

  function startEdit(spirit: SpiritItem) {
    setEditingId(spirit.id)
    setEditName(spirit.nameOrType)
    setEditForce(String(spirit.force))
    setEditServicesMax(String(spirit.servicesMax))
    setEditStatus(spirit.astralStatus)
    setEditPowers(spirit.powers ?? '')
    setEditNotes(spirit.notes ?? '')
  }

  function handleSaveEdit(event: React.FormEvent, spirit: SpiritItem) {
    event.preventDefault()
    if (!editName.trim()) return

    const parsedForce = Number(editForce)
    const force = Number.isFinite(parsedForce) ? Math.max(1, Math.floor(parsedForce)) : spirit.force
    const parsedMax = Number(editServicesMax)
    const clamped = clampSpiritServices(spirit.servicesRemaining, parsedMax)

    commitData({
      ...data,
      spirits: data.spirits.map((item) =>
        item.id === spirit.id
          ? {
              id: item.id,
              nameOrType: editName.trim(),
              force,
              servicesRemaining: clamped.servicesRemaining,
              servicesMax: clamped.servicesMax,
              isBound: item.isBound,
              astralStatus: editStatus.trim() || item.astralStatus,
              ...(editPowers.trim() ? { powers: editPowers.trim() } : {}),
              ...(editNotes.trim() ? { notes: editNotes.trim() } : {}),
            }
          : item,
      ),
    })
    setEditingId(null)
  }

  function handleDelete(id: string) {
    commitData({
      ...data,
      spirits: data.spirits.filter((item) => item.id !== id),
    })
  }

  function renderSpiritList(
    spirits: SpiritItem[],
    sectionId: string,
    emptyText: string,
  ) {
    if (spirits.length === 0) {
      return (
        <div className="wireframe-inset px-3 py-3 text-xs text-app-text-muted">
          {emptyText}
        </div>
      )
    }

    return (
      <ul id={sectionId} className="flex flex-col gap-2">
        {spirits.map((spirit) => {
          if (editingId === spirit.id) {
            return (
              <li key={spirit.id} className="wireframe-inset p-2.5">
                <form
                  onSubmit={(e) => handleSaveEdit(e, spirit)}
                  className="flex flex-col gap-2"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      id={`spirit-edit-name-${spirit.id}`}
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Typ / Name"
                      className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text sm:col-span-2"
                    />
                    <input
                      id={`spirit-edit-force-${spirit.id}`}
                      type="number"
                      min={1}
                      value={editForce}
                      onChange={(e) => setEditForce(e.target.value)}
                      aria-label="Kraftstufe"
                      className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      id={`spirit-edit-services-max-${spirit.id}`}
                      type="number"
                      min={0}
                      value={editServicesMax}
                      onChange={(e) => setEditServicesMax(e.target.value)}
                      placeholder="Max. Dienste"
                      aria-label="Maximale Dienste"
                      className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                    />
                    <input
                      id={`spirit-edit-status-${spirit.id}`}
                      type="text"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      placeholder="Astralzustand"
                      className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                    />
                  </div>
                  <input
                    id={`spirit-edit-powers-${spirit.id}`}
                    type="text"
                    value={editPowers}
                    onChange={(e) => setEditPowers(e.target.value)}
                    placeholder="Kräfte (optional)"
                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                  />
                  <input
                    id={`spirit-edit-notes-${spirit.id}`}
                    type="text"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Notizen (optional)"
                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Bearbeitung abbrechen"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      id={`spirit-edit-save-${spirit.id}`}
                      type="submit"
                      aria-label="Geist speichern"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </li>
            )
          }

          const servicesEmpty = spirit.servicesRemaining === 0

          return (
            <li
              key={spirit.id}
              className={`wireframe-inset flex flex-col gap-2.5 p-2.5 ${
                servicesEmpty ? 'opacity-80' : ''
              }`}
            >
              {/* Kopf: Typ, Kraftstufe, Aktionen */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="break-words text-sm font-semibold text-app-text">
                      {spirit.nameOrType}
                    </span>
                    <span className="tabular-nums rounded border border-app-accent/50 bg-app-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-app-accent">
                      Kraft {spirit.force}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <button
                      id={`spirit-status-${spirit.id}`}
                      type="button"
                      onClick={() => cycleAstralStatus(spirit)}
                      title="Klicken zum Wechseln des Astralzustands"
                      className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[11px] text-app-text-muted transition-colors hover:border-app-accent hover:text-app-accent"
                    >
                      {spirit.astralStatus}
                    </button>
                    <button
                      id={`spirit-toggle-bound-${spirit.id}`}
                      type="button"
                      onClick={() => toggleBound(spirit)}
                      className="rounded border border-app-border-subtle bg-app-surface px-1.5 py-0.5 text-[10px] text-app-text-muted transition-colors hover:border-app-accent hover:text-app-text"
                    >
                      {spirit.isBound ? 'Als aktiv setzen' : 'Binden'}
                    </button>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    id={`spirit-edit-${spirit.id}`}
                    type="button"
                    onClick={() => startEdit(spirit)}
                    aria-label={`${spirit.nameOrType} bearbeiten`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-bg text-app-text-muted hover:border-app-accent hover:text-app-accent"
                  >
                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    id={`spirit-delete-${spirit.id}`}
                    type="button"
                    onClick={() => handleDelete(spirit.id)}
                    aria-label={`${spirit.nameOrType} löschen`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-bg text-app-text-muted hover:border-status-error hover:text-status-error"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Optionale Kräfte & Notizen */}
              {(spirit.powers || spirit.notes) && (
                <div className="flex flex-col gap-0.5 text-[11px] text-app-text-muted">
                  {spirit.powers && (
                    <div className="break-words">
                      <span className="font-medium text-app-text">Kräfte:</span>{' '}
                      {spirit.powers}
                    </div>
                  )}
                  {spirit.notes && <div className="break-words">{spirit.notes}</div>}
                </div>
              )}

              {/* Großer - / + Dienst-Zähler */}
              <div className="flex items-center justify-between gap-2 border-t border-app-border-subtle pt-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-app-text-muted">
                  Dienste
                </span>
                <div className="flex items-center gap-2">
                  <button
                    id={`spirit-services-dec-${spirit.id}`}
                    type="button"
                    disabled={spirit.servicesRemaining <= 0}
                    onClick={() => stepServices(spirit, -1)}
                    aria-label={`Dienst für ${spirit.nameOrType} abstreichen`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-app-border bg-app-surface text-app-text transition-colors hover:border-app-accent hover:text-app-accent disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span
                    id={`spirit-services-${spirit.id}`}
                    className={`tabular-nums min-w-[3.75rem] text-center text-base font-semibold ${
                      servicesEmpty ? 'text-status-warn' : 'text-app-text'
                    }`}
                  >
                    {spirit.servicesRemaining} / {spirit.servicesMax}
                  </span>
                  <button
                    id={`spirit-services-inc-${spirit.id}`}
                    type="button"
                    disabled={spirit.servicesRemaining >= spirit.servicesMax}
                    onClick={() => stepServices(spirit, 1)}
                    aria-label={`Dienst für ${spirit.nameOrType} hinzufügen`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-app-border bg-app-surface text-app-text transition-colors hover:border-app-accent hover:text-app-accent disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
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
    <div className="flex flex-col gap-3">
      {/* 1. Kompakte Kennzahlen-Leiste */}
      <section aria-label="Beschwörungs-Kennzahlen" className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-2 2xl:grid-cols-4">
          {/* BESCHWÖREN */}
          <div className="wireframe-inset flex flex-col gap-1.5 p-2">
            <div className="text-center text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Beschwören
            </div>
            <div className="flex items-center justify-between gap-1">
              <button
                id="summoning-summon-dec"
                type="button"
                onClick={() =>
                  stepMetric('summoningPool', metrics.summoningPool, -1)
                }
                aria-label="Beschwören-Pool verringern"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span
                id="summoning-metric-summon"
                className="tabular-nums text-base font-semibold text-app-text"
              >
                {metrics.summoningPool} W
              </span>
              <button
                id="summoning-summon-inc"
                type="button"
                onClick={() =>
                  stepMetric('summoningPool', metrics.summoningPool, 1)
                }
                aria-label="Beschwören-Pool erhöhen"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* BINDEN */}
          <div className="wireframe-inset flex flex-col gap-1.5 p-2">
            <div className="text-center text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Binden
            </div>
            <div className="flex items-center justify-between gap-1">
              <button
                id="summoning-bind-dec"
                type="button"
                onClick={() =>
                  stepMetric('bindingPool', metrics.bindingPool, -1)
                }
                aria-label="Binden-Pool verringern"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span
                id="summoning-metric-bind"
                className="tabular-nums text-base font-semibold text-app-text"
              >
                {metrics.bindingPool} W
              </span>
              <button
                id="summoning-bind-inc"
                type="button"
                onClick={() =>
                  stepMetric('bindingPool', metrics.bindingPool, 1)
                }
                aria-label="Binden-Pool erhöhen"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* ENTZUG */}
          <div className="wireframe-inset flex flex-col gap-1.5 p-2">
            <div className="text-center text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Entzug
            </div>
            <div className="flex items-center justify-between gap-1">
              <button
                id="summoning-drain-dec"
                type="button"
                onClick={() => stepMetric('drainPool', metrics.drainPool, -1)}
                aria-label="Entzug-Pool verringern"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span
                id="summoning-metric-drain"
                className="tabular-nums text-base font-semibold text-app-accent"
              >
                {metrics.drainPool} W
              </span>
              <button
                id="summoning-drain-inc"
                type="button"
                onClick={() => stepMetric('drainPool', metrics.drainPool, 1)}
                aria-label="Entzug-Pool erhöhen"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* GEISTER-ANZAHL */}
          <div className="wireframe-inset flex flex-col items-center justify-center gap-0.5 p-2">
            <div className="text-center text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Geister-Anzahl
            </div>
            <div
              id="summoning-metric-count"
              className="tabular-nums text-lg font-semibold leading-tight text-app-text"
            >
              {metrics.totalCount}
            </div>
            <div className="tabular-nums text-[10px] text-app-text-muted">
              {metrics.activeCount} aktiv · {metrics.boundCount} geb.
            </div>
          </div>
        </div>

        {hasMetricOverrides && (
          <div className="flex justify-end">
            <button
              id="summoning-reset-metrics"
              type="button"
              onClick={resetMetricOverrides}
              className="inline-flex items-center gap-1 rounded border border-app-border-subtle bg-app-bg px-2 py-0.5 text-[10px] text-app-text-muted hover:border-app-accent hover:text-app-accent"
            >
              <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
              Pools automatisch aus Attributen/Fertigkeiten berechnen
            </button>
          </div>
        )}
      </section>

      {/* 2. Aktive Geister (beschworen) */}
      <section aria-labelledby="summoning-active-heading" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="summoning-active-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text"
          >
            Aktive Geister (beschworen)
          </h3>
          <span className="tabular-nums rounded border border-app-accent/40 bg-app-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-app-accent">
            {activeSpirits.length}
          </span>
        </div>
        {renderSpiritList(
          activeSpirits,
          'summoning-section-active',
          'Derzeit keine aktiven beschworenen Geister.',
        )}
      </section>

      {/* 3. Gebundene Geister */}
      <section aria-labelledby="summoning-bound-heading" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="summoning-bound-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text"
          >
            Gebundene Geister
          </h3>
          <span className="tabular-nums rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[11px] font-medium text-app-text-muted">
            {boundSpirits.length}
          </span>
        </div>
        {renderSpiritList(
          boundSpirits,
          'summoning-section-bound',
          'Noch keine gebundenen Geister eingetragen.',
        )}
      </section>

      {/* 4. Inline-Formular & zwei Buttons am unteren Rand */}
      {formMode !== null && (
        <form
          onSubmit={handleCreateSpirit}
          className="wireframe-inset flex flex-col gap-2.5 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-app-text">
              <Flame className="h-3.5 w-3.5 text-app-accent" aria-hidden="true" />
              {formMode === 'bind' ? 'Geist binden' : 'Geist beschwören'}
            </h3>
            <button
              id="spirit-form-cancel"
              type="button"
              onClick={() => setFormMode(null)}
              aria-label="Formular schließen"
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
            Geist-Typ / Name
            <input
              id="spirit-form-name"
              type="text"
              required
              placeholder="z. B. Geist des Feuers"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
            />
          </label>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Kraftstufe
              <input
                id="spirit-form-force"
                type="number"
                min={1}
                value={formForce}
                onChange={(e) => setFormForce(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Dienste
              <input
                id="spirit-form-services"
                type="number"
                min={0}
                value={formServices}
                onChange={(e) => setFormServices(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
              />
            </label>
            <label className="col-span-2 flex flex-col gap-1 text-[11px] text-app-text-muted sm:col-span-1">
              Astralzustand
              <input
                id="spirit-form-status"
                type="text"
                list="astral-status-presets"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
              />
              <datalist id="astral-status-presets">
                {ASTRAL_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
            Kräfte (optional)
            <input
              id="spirit-form-powers"
              type="text"
              placeholder="z. B. Materialisation, Schutz"
              value={formPowers}
              onChange={(e) => setFormPowers(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
            Notizen (optional)
            <input
              id="spirit-form-notes"
              type="text"
              placeholder="Optionale Anmerkung"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
            />
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormMode(null)}
              className="rounded border border-app-border-subtle bg-app-surface px-3 py-1.5 text-xs text-app-text-muted hover:text-app-text"
            >
              Abbrechen
            </button>
            <button
              id="spirit-form-submit"
              type="submit"
              className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink"
            >
              Speichern
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          id="summoning-add-summoned"
          type="button"
          onClick={() => openCreateForm('summon')}
          className="inline-flex items-center justify-center gap-1.5 rounded border border-app-accent/60 bg-app-accent-soft px-3 py-2 text-xs font-semibold text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Geist beschwören
        </button>
        <button
          id="summoning-add-bound"
          type="button"
          onClick={() => openCreateForm('bind')}
          className="inline-flex items-center justify-center gap-1.5 rounded border border-app-border bg-app-surface px-3 py-2 text-xs font-semibold text-app-text transition-colors hover:border-app-accent hover:text-app-accent"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Geist binden
        </button>
      </div>
    </div>
  )
}
