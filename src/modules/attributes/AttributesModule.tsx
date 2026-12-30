import { useMemo, useState } from 'react'
import { Check, Minus, Plus, X } from 'lucide-react'
import type { SheetModuleProps } from '../registry'
import {
  CORE_ATTRIBUTE_KEYS,
  calculateInitiative,
  formatEssence,
  getAttributeDelta,
  getAttributesData,
  getEffectiveAttribute,
  roundAttr,
  type AttributeItem,
  type AttributeKey,
} from './model'

/**
 * Modul `attributes`:
 * - 2×4-Raster für die 8 Kernattribute (KON, GES, REA, STR, CHA, INT, LOG, WIL)
 *   mit Basis- und optionalem modifiziertem Wert (`5 / 7` + `+2`-Badge in `#4BCFFA`).
 * - Darunter kompakte Karten für EDG (sync mit `vitals.edgeMax`), ESS, INI und MAG / RES.
 */
export function AttributesModule({
  character,
  onUpdateCharacter,
}: SheetModuleProps) {
  const data = useMemo(() => getAttributesData(character), [character])
  const [editingKey, setEditingKey] = useState<AttributeKey | 'INI' | null>(null)
  const [baseDraft, setBaseDraft] = useState('')
  const [augDraft, setAugDraft] = useState('')
  const [iniBonusDraft, setIniBonusDraft] = useState('')

  const byKey = useMemo(() => {
    const map = new Map<AttributeKey, AttributeItem>()
    for (const item of data.items) {
      map.set(item.key, item)
    }
    return map
  }, [data.items])

  const ini = useMemo(
    () => calculateInitiative(data.items, data.initiativePasses, data.initiativeBonus ?? 0),
    [data.items, data.initiativePasses, data.initiativeBonus],
  )

  function commitAttributes(
    nextItems: AttributeItem[],
    nextPasses = data.initiativePasses,
    nextBonus = data.initiativeBonus,
    nextEdgeMax?: number,
  ) {
    const nextVitals =
      nextEdgeMax !== undefined
        ? { ...character.vitals, edgeMax: Math.max(0, Math.floor(nextEdgeMax)) }
        : character.vitals

    onUpdateCharacter({
      ...character,
      vitals: nextVitals,
      modulesData: {
        ...character.modulesData,
        attributes: {
          items: nextItems,
          initiativePasses: Math.max(1, Math.min(5, Math.floor(nextPasses))),
          ...(nextBonus !== undefined && nextBonus !== 0 ? { initiativeBonus: nextBonus } : {}),
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function stepAttribute(key: AttributeKey, direction: -1 | 1) {
    const step = key === 'ESS' ? 0.5 : 1
    let syncedEdgeMax: number | undefined

    const nextItems = data.items.map((item) => {
      if (item.key !== key) return item
      const nextBase = Math.max(0, roundAttr(item.base + direction * step))
      if (key === 'EDG') {
        syncedEdgeMax = Math.min(12, nextBase)
      }
      if (item.augmented !== undefined) {
        const delta = roundAttr(item.augmented - item.base)
        const nextAug = Math.max(0, roundAttr((key === 'EDG' ? syncedEdgeMax ?? nextBase : nextBase) + delta))
        return {
          ...item,
          base: key === 'EDG' ? syncedEdgeMax ?? nextBase : nextBase,
          augmented: nextAug,
        }
      }
      return {
        ...item,
        base: key === 'EDG' ? syncedEdgeMax ?? nextBase : nextBase,
      }
    })

    commitAttributes(nextItems, data.initiativePasses, data.initiativeBonus, syncedEdgeMax)
  }

  function startEditAttribute(item: AttributeItem) {
    setEditingKey(item.key)
    setBaseDraft(String(item.base))
    setAugDraft(item.augmented !== undefined ? String(item.augmented) : '')
  }

  function saveEditAttribute(event: React.FormEvent, key: AttributeKey) {
    event.preventDefault()
    const parsedBase = Number(baseDraft.replace(',', '.'))
    if (!Number.isFinite(parsedBase)) return
    const safeBase =
      key === 'EDG'
        ? Math.max(0, Math.min(12, Math.floor(parsedBase)))
        : Math.max(0, roundAttr(parsedBase))

    const rawAug = augDraft.trim().replace(',', '.')
    let nextAug: number | undefined
    if (rawAug !== '') {
      const parsedAug = Number(rawAug)
      if (Number.isFinite(parsedAug)) {
        nextAug = Math.max(0, roundAttr(parsedAug))
      }
    }

    const nextItems = data.items.map((item) => {
      if (item.key !== key) return item
      const updated: AttributeItem = {
        key: item.key,
        label: item.label,
        base: safeBase,
        ...(nextAug !== undefined ? { augmented: nextAug } : {}),
      }
      return updated
    })

    commitAttributes(
      nextItems,
      data.initiativePasses,
      data.initiativeBonus,
      key === 'EDG' ? safeBase : undefined,
    )
    setEditingKey(null)
  }

  function startEditIni() {
    setEditingKey('INI')
    setIniBonusDraft(data.initiativeBonus ? String(data.initiativeBonus) : '')
  }

  function saveEditIni(event: React.FormEvent) {
    event.preventDefault()
    const raw = iniBonusDraft.trim().replace(',', '.')
    const parsed = raw === '' ? 0 : Number(raw)
    if (!Number.isFinite(parsed)) return
    commitAttributes(data.items, data.initiativePasses, roundAttr(parsed))
    setEditingKey(null)
  }

  function renderDeltaBadge(delta: number) {
    if (delta === 0) return null
    const text = delta > 0 ? `+${delta}` : String(delta)
    return (
      <span
        title="Abweichung durch Cyberware / Magie / Bonus"
        className="tabular-nums shrink-0 rounded border border-app-accent/60 bg-app-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-app-accent"
      >
        {text}
      </span>
    )
  }

  const edg = byKey.get('EDG')!
  const ess = byKey.get('ESS')!
  const mag = byKey.get('MAG')!
  const res = byKey.get('RES')!
  const essEffective = getEffectiveAttribute(ess)
  const essDepleted = essEffective <= 0

  return (
    <div className="flex flex-col gap-3">
      {/* 2×4-Raster der 8 Kernattribute */}
      <section className="flex flex-col gap-2" aria-labelledby="attributes-core-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="attributes-core-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Kernattribute
          </h3>
          <span className="text-[11px] text-app-text-muted">
            Klick auf Wert für Basis / Mod.
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CORE_ATTRIBUTE_KEYS.map((key) => {
            const item = byKey.get(key)
            if (!item) return null
            const delta = getAttributeDelta(item)
            const isEditing = editingKey === key

            return (
              <div
                key={key}
                id={`attr-tile-${key}`}
                className="wireframe-inset flex flex-col justify-between gap-2 p-2.5"
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-semibold tracking-wider text-app-text">
                      {item.key}
                    </div>
                    <div className="truncate text-[10px] text-app-text-muted">
                      {item.label}
                    </div>
                  </div>
                  {renderDeltaBadge(delta)}
                </div>

                {isEditing ? (
                  <form
                    onSubmit={(e) => saveEditAttribute(e, key)}
                    className="flex flex-col gap-1.5"
                  >
                    <div className="grid grid-cols-2 gap-1">
                      <label className="flex flex-col gap-0.5 text-[10px] text-app-text-muted">
                        Basis
                        <input
                          id={`attr-input-base-${key}`}
                          type="number"
                          min={0}
                          step={1}
                          autoFocus
                          value={baseDraft}
                          onChange={(e) => setBaseDraft(e.target.value)}
                          className="tabular-nums w-full rounded border border-app-border bg-app-bg px-1 py-0.5 text-center text-xs text-app-text [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5 text-[10px] text-app-text-muted">
                        Mod.
                        <input
                          id={`attr-input-aug-${key}`}
                          type="number"
                          min={0}
                          step={1}
                          placeholder="—"
                          value={augDraft}
                          onChange={(e) => setAugDraft(e.target.value)}
                          className="tabular-nums w-full rounded border border-app-border bg-app-bg px-1 py-0.5 text-center text-xs text-app-accent placeholder:text-app-text-muted/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingKey(null)}
                        aria-label="Abbrechen"
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        id={`attr-save-${key}`}
                        type="submit"
                        aria-label="Speichern"
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <button
                      id={`attr-edit-toggle-${key}`}
                      type="button"
                      onClick={() => startEditAttribute(item)}
                      title={`${item.label} bearbeiten (Basis / Modifiziert)`}
                      className="tabular-nums flex min-h-9 items-center justify-center rounded border border-transparent bg-app-bg px-1 py-1 text-center text-lg font-semibold leading-none text-app-text transition-colors hover:border-app-accent"
                    >
                      {item.augmented !== undefined ? (
                        <span>
                          {item.base}{' '}
                          <span className="text-sm font-normal text-app-text-muted">/</span>{' '}
                          <span className="text-app-accent">{item.augmented}</span>
                        </span>
                      ) : (
                        <span>{item.base}</span>
                      )}
                    </button>

                    <div className="flex items-center justify-between gap-1">
                      <button
                        id={`attr-dec-${key}`}
                        type="button"
                        onClick={() => stepAttribute(key, -1)}
                        aria-label={`${item.label} verringern`}
                        className="inline-flex h-7 flex-1 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent hover:text-app-accent"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        id={`attr-inc-${key}`}
                        type="button"
                        onClick={() => stepAttribute(key, 1)}
                        aria-label={`${item.label} erhöhen`}
                        className="inline-flex h-7 flex-1 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent hover:text-app-accent"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Sonderattribute: EDG, ESS, INI, MAG / RES */}
      <section
        className="flex flex-col gap-2 border-t border-app-border-subtle pt-3"
        aria-labelledby="attributes-special-heading"
      >
        <h3
          id="attributes-special-heading"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Sonderattribute &amp; Abgeleitete Werte
        </h3>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {/* EDG – synchronisiert mit character.vitals.edgeMax */}
          <div id="attr-tile-EDG" className="wireframe-inset flex flex-col gap-2 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold tracking-wider text-app-text">
                  EDG · Edge
                </div>
                <div className="text-[10px] text-app-text-muted">
                  Synchron mit Edge max ({character.vitals.edgeMax})
                </div>
              </div>
              {renderDeltaBadge(getAttributeDelta(edg))}
            </div>

            {editingKey === 'EDG' ? (
              <form
                onSubmit={(e) => saveEditAttribute(e, 'EDG')}
                className="flex items-center gap-1.5"
              >
                <input
                  id="attr-input-base-EDG"
                  type="number"
                  min={0}
                  max={12}
                  step={1}
                  autoFocus
                  value={baseDraft}
                  onChange={(e) => setBaseDraft(e.target.value)}
                  className="tabular-nums w-16 rounded border border-app-border bg-app-bg px-1.5 py-1 text-center text-sm text-app-text"
                />
                <input
                  id="attr-input-aug-EDG"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Mod."
                  value={augDraft}
                  onChange={(e) => setAugDraft(e.target.value)}
                  className="tabular-nums w-16 rounded border border-app-border bg-app-bg px-1.5 py-1 text-center text-sm text-app-accent placeholder:text-app-text-muted/50"
                />
                <button
                  id="attr-save-EDG"
                  type="submit"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingKey(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button
                  id="attr-dec-EDG"
                  type="button"
                  onClick={() => stepAttribute('EDG', -1)}
                  aria-label="Edge Maximum verringern"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  id="attr-edit-toggle-EDG"
                  type="button"
                  onClick={() => startEditAttribute(edg)}
                  className="tabular-nums flex-1 rounded bg-app-bg py-1 text-center text-lg font-semibold text-app-text hover:border hover:border-app-accent"
                >
                  {character.vitals.edgeCurrent} /{' '}
                  {edg.augmented !== undefined ? (
                    <span className="text-app-accent">{edg.augmented}</span>
                  ) : (
                    <span>{edg.base}</span>
                  )}
                </button>
                <button
                  id="attr-inc-EDG"
                  type="button"
                  onClick={() => stepAttribute('EDG', 1)}
                  aria-label="Edge Maximum erhöhen"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* ESS – Essenz */}
          <div
            id="attr-tile-ESS"
            className={`wireframe-inset flex flex-col gap-2 p-2.5 ${
              essDepleted ? 'border-status-error bg-status-error-bg/50' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div
                  className={`text-xs font-semibold tracking-wider ${
                    essDepleted ? 'text-status-error' : 'text-app-text'
                  }`}
                >
                  ESS · Essenz
                </div>
                <div className="text-[10px] text-app-text-muted">
                  Verlust durch Implantate / Eingriffe
                </div>
              </div>
              {renderDeltaBadge(getAttributeDelta(ess))}
            </div>

            {editingKey === 'ESS' ? (
              <form
                onSubmit={(e) => saveEditAttribute(e, 'ESS')}
                className="flex items-center gap-1.5"
              >
                <input
                  id="attr-input-base-ESS"
                  type="number"
                  min={0}
                  step={0.1}
                  autoFocus
                  value={baseDraft}
                  onChange={(e) => setBaseDraft(e.target.value)}
                  className="tabular-nums w-16 rounded border border-app-border bg-app-bg px-1.5 py-1 text-center text-sm text-app-text"
                />
                <input
                  id="attr-input-aug-ESS"
                  type="number"
                  min={0}
                  step={0.1}
                  placeholder="Mod."
                  value={augDraft}
                  onChange={(e) => setAugDraft(e.target.value)}
                  className="tabular-nums w-16 rounded border border-app-border bg-app-bg px-1.5 py-1 text-center text-sm text-app-accent placeholder:text-app-text-muted/50"
                />
                <button
                  id="attr-save-ESS"
                  type="submit"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingKey(null)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button
                  id="attr-dec-ESS"
                  type="button"
                  onClick={() => stepAttribute('ESS', -1)}
                  aria-label="Essenz verringern"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  id="attr-edit-toggle-ESS"
                  type="button"
                  onClick={() => startEditAttribute(ess)}
                  className={`tabular-nums flex-1 rounded bg-app-bg py-1 text-center text-lg font-semibold ${
                    essDepleted ? 'text-status-error' : 'text-app-text'
                  }`}
                >
                  {formatEssence(essEffective)}{' '}
                  <span className="text-sm font-normal text-app-text-muted">/ 6,0</span>
                </button>
                <button
                  id="attr-inc-ESS"
                  type="button"
                  onClick={() => stepAttribute('ESS', 1)}
                  aria-label="Essenz erhöhen"
                  className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* INI – Initiative (REA + INT + optionaler Bonus) + Initiativedurchgänge */}
          <div id="attr-tile-INI" className="wireframe-inset flex flex-col gap-2 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold tracking-wider text-app-text">
                  INI · Initiative
                </div>
                <div className="text-[10px] text-app-text-muted">
                  Automatisch: REA + INT
                  {data.initiativeBonus ? ` (${data.initiativeBonus > 0 ? '+' : ''}${data.initiativeBonus})` : ''}
                </div>
              </div>
              {renderDeltaBadge(ini.delta)}
            </div>

            <div className="flex items-center justify-between gap-2">
              {editingKey === 'INI' ? (
                <form onSubmit={saveEditIni} className="flex flex-1 items-center gap-1.5">
                  <input
                    id="attr-ini-bonus-input"
                    type="number"
                    step={1}
                    autoFocus
                    placeholder="Bonus"
                    value={iniBonusDraft}
                    onChange={(e) => setIniBonusDraft(e.target.value)}
                    className="tabular-nums w-20 rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-accent placeholder:text-app-text-muted/50"
                  />
                  <button
                    id="attr-ini-bonus-save"
                    type="submit"
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingKey(null)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  id="attr-ini-display"
                  type="button"
                  onClick={startEditIni}
                  title="Klicken für optionalen INI-Bonus"
                  className="tabular-nums flex-1 rounded bg-app-bg px-2 py-1 text-left text-base font-semibold text-app-text hover:border hover:border-app-accent"
                >
                  {ini.delta !== 0 ? (
                    <>
                      {ini.baseIni}{' '}
                      <span className="text-xs font-normal text-app-text-muted">/</span>{' '}
                      <span className="text-app-accent">{ini.effectiveIni}</span>
                    </>
                  ) : (
                    ini.effectiveIni
                  )}{' '}
                  <span className="text-xs font-normal text-app-text-muted">
                    · {ini.passes} ID
                  </span>
                </button>
              )}

              <div className="flex shrink-0 items-center gap-1">
                <button
                  id="attr-ini-passes-dec"
                  type="button"
                  onClick={() =>
                    commitAttributes(data.items, data.initiativePasses - 1, data.initiativeBonus)
                  }
                  aria-label="Initiativedurchgänge verringern"
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <span
                  id="attr-ini-passes"
                  className="tabular-nums w-6 text-center text-xs font-semibold text-app-accent"
                  title="Initiativedurchgänge"
                >
                  {ini.passes}
                </span>
                <button
                  id="attr-ini-passes-inc"
                  type="button"
                  onClick={() =>
                    commitAttributes(data.items, data.initiativePasses + 1, data.initiativeBonus)
                  }
                  aria-label="Initiativedurchgänge erhöhen"
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* MAG / RES */}
          <div id="attr-tile-MAG-RES" className="wireframe-inset flex flex-col gap-2 p-2.5">
            <div className="text-xs font-semibold tracking-wider text-app-text">
              MAG / RES
            </div>
            <div className="flex flex-col gap-1.5">
              {[mag, res].map((special) => {
                const isEditing = editingKey === special.key
                const delta = getAttributeDelta(special)
                return (
                  <div
                    key={special.key}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="w-9 text-xs font-medium text-app-text-muted">
                        {special.key}
                      </span>
                      {renderDeltaBadge(delta)}
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={(e) => saveEditAttribute(e, special.key)}
                        className="flex items-center gap-1"
                      >
                        <input
                          id={`attr-input-base-${special.key}`}
                          type="number"
                          min={0}
                          step={1}
                          autoFocus
                          value={baseDraft}
                          onChange={(e) => setBaseDraft(e.target.value)}
                          className="tabular-nums w-12 rounded border border-app-border bg-app-bg px-1 py-0.5 text-center text-xs text-app-text"
                        />
                        <input
                          id={`attr-input-aug-${special.key}`}
                          type="number"
                          min={0}
                          step={1}
                          placeholder="Mod."
                          value={augDraft}
                          onChange={(e) => setAugDraft(e.target.value)}
                          className="tabular-nums w-12 rounded border border-app-border bg-app-bg px-1 py-0.5 text-center text-xs text-app-accent placeholder:text-app-text-muted/50"
                        />
                        <button
                          id={`attr-save-${special.key}`}
                          type="submit"
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          id={`attr-dec-${special.key}`}
                          type="button"
                          onClick={() => stepAttribute(special.key, -1)}
                          aria-label={`${special.label} verringern`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          id={`attr-edit-toggle-${special.key}`}
                          type="button"
                          onClick={() => startEditAttribute(special)}
                          className="tabular-nums min-w-10 rounded bg-app-bg px-1.5 py-0.5 text-center text-xs font-semibold text-app-text"
                        >
                          {special.augmented !== undefined ? (
                            <>
                              {special.base} /{' '}
                              <span className="text-app-accent">{special.augmented}</span>
                            </>
                          ) : (
                            special.base
                          )}
                        </button>
                        <button
                          id={`attr-inc-${special.key}`}
                          type="button"
                          onClick={() => stepAttribute(special.key, 1)}
                          aria-label={`${special.label} erhöhen`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
