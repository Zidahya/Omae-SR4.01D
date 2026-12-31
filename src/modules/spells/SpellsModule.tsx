import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Minus,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import type { QuickDicePool } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import {
  getAttributesData,
  getEffectiveAttribute,
  roundAttr,
} from '../attributes/model'
import {
  SPELL_CATEGORIES,
  SPELL_CATEGORY_LABELS,
  TRADITION_PRESETS,
  calculateDrainFromAttributes,
  getSpellsData,
  type MagicMeta,
  type SpellCategory,
  type SpellItem,
} from './model'

/**
 * Modul `spells` (Bereich Magie):
 * - Info-Leiste: MAGIE (synchron mit Attribut MAG), TRADITION & ENTZUGSWIDERSTAND
 * - Einklappbare Kategorien: Kampf, Wahrnehmung, Illusion, Heilung, Manipulation
 * - Inline-Formular `+ Neuen Zauber hinzufügen` sowie Edit/Delete je Karte
 */
export function SpellsModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const data = useMemo(() => getSpellsData(character), [character])
  const attributesData = useMemo(() => getAttributesData(character), [character])
  const quickPools = character.quickPools ?? []

  const magAttr = attributesData.items.find((attr) => attr.key === 'MAG')
  const magBase = magAttr?.base ?? 0
  const magEffective = magAttr ? getEffectiveAttribute(magAttr) : 0

  const autoDrainPool = useMemo(
    () => calculateDrainFromAttributes(data.meta.drainAttributes, attributesData.items),
    [data.meta.drainAttributes, attributesData.items],
  )

  const spellsByCategory = useMemo(() => {
    const grouped: Record<SpellCategory, SpellItem[]> = {
      KAMPF: [],
      WAHRNEHMUNG: [],
      ILLUSION: [],
      HEILUNG: [],
      MANIPULATION: [],
    }
    for (const spell of data.items) {
      grouped[spell.category].push(spell)
    }
    return grouped
  }, [data.items])

  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({})

  // Tradition & Entzugsattribute bearbeiten
  const [editingTradition, setEditingTradition] = useState(false)
  const [traditionDraft, setTraditionDraft] = useState(data.meta.tradition)
  const [drainAttrsDraft, setDrainAttrsDraft] = useState(data.meta.drainAttributes)

  // Formular: neuen Zauber anlegen
  const [showAddForm, setShowAddForm] = useState(false)
  const [formName, setFormName] = useState('')
  const [formCategory, setFormCategory] = useState<SpellCategory>('KAMPF')
  const [formDrain, setFormDrain] = useState('(K/2)+1')
  const [formRange, setFormRange] = useState('BL')
  const [formType, setFormType] = useState('M')
  const [formDuration, setFormDuration] = useState('S')
  const [formNotes, setFormNotes] = useState('')
  const [formBook, setFormBook] = useState('')
  const [formPage, setFormPage] = useState('')

  // Inline-Edit für bestehenden Zauber
  const [editingSpellId, setEditingSpellId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editCategory, setEditCategory] = useState<SpellCategory>('KAMPF')
  const [editDrain, setEditDrain] = useState('')
  const [editRange, setEditRange] = useState('')
  const [editType, setEditType] = useState('')
  const [editDuration, setEditDuration] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editBook, setEditBook] = useState('')
  const [editPage, setEditPage] = useState('')

  const drainPinName = 'Entzugswiderstand'
  const isDrainPinned = quickPools.some(
    (entry) => entry.name.toLowerCase() === drainPinName.toLowerCase(),
  )

  function commitSpells(
    nextMeta: MagicMeta,
    nextItems: SpellItem[],
    nextQuickPools?: QuickDicePool[],
  ) {
    onUpdateCharacter({
      ...character,
      quickPools: nextQuickPools ?? quickPools,
      modulesData: {
        ...character.modulesData,
        spells: {
          meta: nextMeta,
          items: nextItems,
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function stepMagic(delta: -1 | 1) {
    const nextBase = Math.max(0, roundAttr(magBase + delta))
    const nextItems = attributesData.items.map((attr) =>
      attr.key === 'MAG' ? { ...attr, base: nextBase } : attr,
    )
    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        attributes: {
          ...attributesData,
          items: nextItems,
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function stepDrainPool(delta: -1 | 1) {
    const nextPool = Math.max(0, roundAttr(data.meta.drainPool + delta))
    commitSpells({ ...data.meta, drainPool: nextPool }, data.items)
  }

  function syncDrainPool() {
    if (autoDrainPool === null) return
    commitSpells({ ...data.meta, drainPool: autoDrainPool }, data.items)
  }

  function togglePinDrainPool() {
    const nextPool = data.meta.drainPool
    const existingIndex = quickPools.findIndex(
      (entry) => entry.name.toLowerCase() === drainPinName.toLowerCase(),
    )
    let nextQuickPools: QuickDicePool[]
    if (existingIndex >= 0) {
      nextQuickPools = quickPools.map((entry, idx) =>
        idx === existingIndex ? { ...entry, pool: nextPool } : entry,
      )
    } else {
      nextQuickPools = [
        ...quickPools,
        { id: createId('qp'), name: drainPinName, pool: nextPool },
      ]
    }
    commitSpells(data.meta, data.items, nextQuickPools)
  }

  function openTraditionEdit() {
    setTraditionDraft(data.meta.tradition)
    setDrainAttrsDraft(data.meta.drainAttributes)
    setEditingTradition(true)
  }

  function handleSaveTradition(event: React.FormEvent) {
    event.preventDefault()
    const nextTradition = traditionDraft.trim() || 'Hermetisch'
    const nextAttrs = drainAttrsDraft.trim() || 'WIL + LOG'
    const computed = calculateDrainFromAttributes(nextAttrs, attributesData.items)
    commitSpells(
      {
        tradition: nextTradition,
        drainAttributes: nextAttrs,
        drainPool: computed ?? data.meta.drainPool,
      },
      data.items,
    )
    setEditingTradition(false)
  }

  function toggleCategory(category: SpellCategory) {
    const currentlyOpen =
      expandedOverrides[category] ?? spellsByCategory[category].length > 0
    setExpandedOverrides((prev) => ({
      ...prev,
      [category]: !currentlyOpen,
    }))
  }

  function handleAddSpell(event: React.FormEvent) {
    event.preventDefault()
    const trimmedName = formName.trim()
    if (!trimmedName) return

    const newSpell: SpellItem = {
      id: createId('spl'),
      name: trimmedName,
      category: formCategory,
      drainCode: formDrain.trim() || '(K/2)',
      range: formRange.trim() || 'BL',
      type: formType.trim() || 'M',
      duration: formDuration.trim() || 'S',
      ...(formNotes.trim() ? { notes: formNotes.trim() } : {}),
      ...(formBook.trim() ? { book: formBook.trim() } : {}),
      ...(formPage.trim() ? { page: formPage.trim() } : {}),
    }

    commitSpells(data.meta, [...data.items, newSpell])
    setExpandedOverrides((prev) => ({ ...prev, [formCategory]: true }))
    setFormName('')
    setFormDrain('(K/2)+1')
    setFormRange('BL')
    setFormType('M')
    setFormDuration('S')
    setFormNotes('')
    setFormBook('')
    setFormPage('')
    setShowAddForm(false)
  }

  function startEditSpell(spell: SpellItem) {
    setEditingSpellId(spell.id)
    setEditName(spell.name)
    setEditCategory(spell.category)
    setEditDrain(spell.drainCode)
    setEditRange(spell.range)
    setEditType(spell.type)
    setEditDuration(spell.duration)
    setEditNotes(spell.notes ?? '')
    setEditBook(spell.book ?? '')
    setEditPage(spell.page ?? '')
  }

  function handleSaveSpellEdit(event: React.FormEvent, id: string) {
    event.preventDefault()
    const trimmedName = editName.trim()
    if (!trimmedName) return

    const nextItems = data.items.map((item) =>
      item.id === id
        ? {
            id: item.id,
            name: trimmedName,
            category: editCategory,
            drainCode: editDrain.trim() || '(K/2)',
            range: editRange.trim() || 'BL',
            type: editType.trim() || 'M',
            duration: editDuration.trim() || 'S',
            ...(editNotes.trim() ? { notes: editNotes.trim() } : {}),
            ...(editBook.trim() ? { book: editBook.trim() } : {}),
            ...(editPage.trim() ? { page: editPage.trim() } : {}),
          }
        : item,
    )
    commitSpells(data.meta, nextItems)
    setExpandedOverrides((prev) => ({ ...prev, [editCategory]: true }))
    setEditingSpellId(null)
  }

  function handleDeleteSpell(id: string) {
    commitSpells(
      data.meta,
      data.items.filter((item) => item.id !== id),
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Kompakte Info-Leiste: MAGIE, TRADITION, ENTZUGSWIDERSTAND */}
      <section
        aria-label="Magie-Übersicht"
        className="grid grid-cols-2 gap-2 2xl:grid-cols-3"
      >
        {/* MAGIE */}
        <div className="wireframe-inset flex flex-col justify-between gap-2 p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
            Magie
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <button
              id="spells-mag-dec"
              type="button"
              onClick={() => stepMagic(-1)}
              aria-label="Magie verringern"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 flex-col items-center">
              <span
                id="spells-mag-value"
                className="tabular-nums text-lg font-semibold leading-none text-app-text"
              >
                {magEffective}
              </span>
              {magAttr?.augmented !== undefined && magAttr.augmented !== magBase && (
                <span className="tabular-nums mt-0.5 text-[10px] text-app-text-muted">
                  Basis {magBase}
                </span>
              )}
            </div>
            <button
              id="spells-mag-inc"
              type="button"
              onClick={() => stepMagic(1)}
              aria-label="Magie erhöhen"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* TRADITION */}
        <div className="wireframe-inset flex flex-col justify-between gap-1.5 p-2.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Tradition
            </span>
            {!editingTradition && (
              <button
                id="spells-edit-tradition"
                type="button"
                onClick={openTraditionEdit}
                aria-label="Tradition bearbeiten"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent"
              >
                <Edit3 className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
          {!editingTradition ? (
            <div className="min-w-0">
              <div
                id="spells-tradition-value"
                className="truncate text-sm font-semibold text-app-text"
              >
                {data.meta.tradition}
              </div>
              <div
                id="spells-drain-attrs"
                className="truncate font-mono text-[11px] text-app-text-muted"
              >
                {data.meta.drainAttributes}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveTradition} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap gap-1">
                {TRADITION_PRESETS.map((preset) => (
                  <button
                    key={preset.tradition}
                    type="button"
                    onClick={() => {
                      setTraditionDraft(preset.tradition)
                      setDrainAttrsDraft(preset.drainAttributes)
                    }}
                    className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[10px] text-app-text-muted hover:border-app-accent hover:text-app-accent"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                id="spells-input-tradition"
                type="text"
                placeholder="Tradition"
                value={traditionDraft}
                onChange={(e) => setTraditionDraft(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              />
              <input
                id="spells-input-drain-attrs"
                type="text"
                placeholder="z. B. WIL + LOG"
                value={drainAttrsDraft}
                onChange={(e) => setDrainAttrsDraft(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1 font-mono text-xs text-app-text"
              />
              <div className="flex justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setEditingTradition(false)}
                  aria-label="Tradition-Bearbeitung abbrechen"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  id="spells-save-tradition"
                  type="submit"
                  aria-label="Tradition speichern"
                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* ENTZUGSWIDERSTAND */}
        <div className="wireframe-inset col-span-2 flex flex-col justify-between gap-2 p-2.5 2xl:col-span-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-app-text-muted">
              Entzugswiderstand
            </span>
            <button
              id="spells-pin-drain"
              type="button"
              onClick={togglePinDrainPool}
              title={
                isDrainPinned
                  ? 'In Würfelpools aktualisieren'
                  : 'Als Schnellzugriff-Würfelpool anpinnen'
              }
              aria-label="Entzugswiderstand in Schnellzugriff-Würfelpools anpinnen"
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors ${
                isDrainPinned
                  ? 'border-app-accent/60 bg-app-accent-soft text-app-accent'
                  : 'border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent'
              }`}
            >
              <Pin className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            <button
              id="spells-drain-dec"
              type="button"
              onClick={() => stepDrainPool(-1)}
              aria-label="Entzugswiderstand verringern"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 flex-col items-center">
              <span
                id="spells-drain-pool"
                className="tabular-nums whitespace-nowrap text-lg font-semibold leading-none text-app-accent"
              >
                {data.meta.drainPool} W
              </span>
              {autoDrainPool !== null && autoDrainPool !== data.meta.drainPool && (
                <button
                  id="spells-drain-sync"
                  type="button"
                  onClick={syncDrainPool}
                  className="mt-0.5 inline-flex items-center gap-1 rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[10px] text-app-text-muted hover:border-app-accent hover:text-app-accent"
                >
                  <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                  Auto: {autoDrainPool} W
                </button>
              )}
            </div>
            <button
              id="spells-drain-inc"
              type="button"
              onClick={() => stepDrainPool(1)}
              aria-label="Entzugswiderstand erhöhen"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Einklappbare Zauber-Kategorien */}
      <section aria-label="Zaubersprüche nach Kategorie" className="flex flex-col gap-2">
        {SPELL_CATEGORIES.map((category) => {
          const items = spellsByCategory[category]
          const isExpanded = expandedOverrides[category] ?? items.length > 0
          const label = SPELL_CATEGORY_LABELS[category]

          return (
            <div key={category} className="wireframe-inset overflow-hidden">
              <button
                id={`spell-category-toggle-${category}`}
                type="button"
                aria-expanded={isExpanded}
                onClick={() => toggleCategory(category)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-app-surface"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {isExpanded ? (
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-app-accent"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-app-text-muted"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate text-xs font-semibold uppercase tracking-wider text-app-text">
                    {label}
                  </span>
                </div>
                <span
                  className={`tabular-nums rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                    items.length > 0
                      ? 'border-app-accent/40 bg-app-accent-soft text-app-accent'
                      : 'border-app-border-subtle bg-app-bg text-app-text-muted'
                  }`}
                >
                  {items.length}
                </span>
              </button>

              {isExpanded && (
                <div className="border-t border-app-border-subtle px-2.5 py-2">
                  {items.length === 0 ? (
                    <p className="px-1 py-1 text-xs text-app-text-muted">
                      Keine {label}-Zauber eingetragen.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {items.map((spell) => {
                        if (editingSpellId === spell.id) {
                          return (
                            <li
                              key={spell.id}
                              className="rounded border border-app-border bg-app-surface p-2.5"
                            >
                              <form
                                onSubmit={(e) => handleSaveSpellEdit(e, spell.id)}
                                className="flex flex-col gap-2"
                              >
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    id={`spell-edit-name-${spell.id}`}
                                    type="text"
                                    required
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    placeholder="Zaubername"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                  <select
                                    id={`spell-edit-category-${spell.id}`}
                                    value={editCategory}
                                    onChange={(e) =>
                                      setEditCategory(e.target.value as SpellCategory)
                                    }
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  >
                                    {SPELL_CATEGORIES.map((cat) => (
                                      <option key={cat} value={cat}>
                                        {SPELL_CATEGORY_LABELS[cat]}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                  <input
                                    id={`spell-edit-drain-${spell.id}`}
                                    type="text"
                                    value={editDrain}
                                    onChange={(e) => setEditDrain(e.target.value)}
                                    placeholder="Entzug"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 font-mono text-xs text-app-text"
                                  />
                                  <input
                                    id={`spell-edit-range-${spell.id}`}
                                    type="text"
                                    value={editRange}
                                    onChange={(e) => setEditRange(e.target.value)}
                                    placeholder="RW"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                  <input
                                    id={`spell-edit-type-${spell.id}`}
                                    type="text"
                                    value={editType}
                                    onChange={(e) => setEditType(e.target.value)}
                                    placeholder="Art"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                  <input
                                    id={`spell-edit-duration-${spell.id}`}
                                    type="text"
                                    value={editDuration}
                                    onChange={(e) => setEditDuration(e.target.value)}
                                    placeholder="Dauer"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                </div>
                                <input
                                  type="text"
                                  value={editNotes}
                                  onChange={(e) => setEditNotes(e.target.value)}
                                  placeholder="Notiz (optional)"
                                  className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={editBook}
                                    onChange={(e) => setEditBook(e.target.value)}
                                    placeholder="Buch (optional)"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                  <input
                                    type="text"
                                    value={editPage}
                                    onChange={(e) => setEditPage(e.target.value)}
                                    placeholder="Seite (optional)"
                                    className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
                                  />
                                </div>
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingSpellId(null)}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
                                    aria-label="Bearbeitung abbrechen"
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    id={`spell-edit-save-${spell.id}`}
                                    type="submit"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
                                    aria-label="Änderungen speichern"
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
                            key={spell.id}
                            className="flex flex-col gap-1.5 rounded border border-app-border-subtle bg-app-surface p-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="min-w-0 break-words text-sm font-semibold text-app-text">
                                {spell.name}
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  id={`spell-edit-${spell.id}`}
                                  type="button"
                                  onClick={() => startEditSpell(spell)}
                                  aria-label={`${spell.name} bearbeiten`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-bg text-app-text-muted hover:border-app-accent hover:text-app-accent"
                                >
                                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  id={`spell-delete-${spell.id}`}
                                  type="button"
                                  onClick={() => handleDeleteSpell(spell.id)}
                                  aria-label={`${spell.name} löschen`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle bg-app-bg text-app-text-muted hover:border-status-error hover:text-status-error"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded border border-app-accent/50 bg-app-accent-soft px-1.5 py-0.5 font-mono font-medium text-app-accent">
                                Entzug: {spell.drainCode}
                              </span>
                              <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-app-text-muted">
                                RW: <span className="text-app-text">{spell.range}</span>
                              </span>
                              <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-app-text-muted">
                                Art: <span className="text-app-text">{spell.type}</span>
                              </span>
                              <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-app-text-muted">
                                Dauer: <span className="text-app-text">{spell.duration}</span>
                              </span>
                            </div>

                            {(spell.notes || spell.book || spell.page) && (
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-app-text-muted">
                                {spell.notes && (
                                  <span className="min-w-0 break-words">{spell.notes}</span>
                                )}
                                {(spell.book || spell.page) && (
                                  <span className="shrink-0 font-mono text-[10px]">
                                    {[spell.book, spell.page ? `S. ${spell.page}` : '']
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                )}
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </section>

      {/* 3. Button & Inline-Formular: + Neuen Zauber hinzufügen */}
      <section aria-label="Neuen Zauber hinzufügen">
        {!showAddForm ? (
          <button
            id="spells-toggle-form"
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-app-accent/60 bg-app-accent-soft px-3 py-2 text-xs font-semibold text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Neuen Zauber hinzufügen
          </button>
        ) : (
          <form
            onSubmit={handleAddSpell}
            className="wireframe-inset flex flex-col gap-2.5 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-app-text">
                Neuer Zauber
              </h3>
              <button
                id="spell-form-cancel"
                type="button"
                onClick={() => setShowAddForm(false)}
                aria-label="Formular schließen"
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:text-app-text"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Name
                <input
                  id="spell-form-name"
                  type="text"
                  required
                  placeholder="z. B. Betäubungsblitz"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Kategorie
                <select
                  id="spell-form-category"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as SpellCategory)}
                  className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
                >
                  {SPELL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {SPELL_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Entzug
                <input
                  id="spell-form-drain"
                  type="text"
                  placeholder="(K/2)+1"
                  value={formDrain}
                  onChange={(e) => setFormDrain(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 font-mono text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Reichweite
                <input
                  id="spell-form-range"
                  type="text"
                  placeholder="BL"
                  value={formRange}
                  onChange={(e) => setFormRange(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Art
                <input
                  id="spell-form-type"
                  type="text"
                  placeholder="M / P"
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Dauer
                <input
                  id="spell-form-duration"
                  type="text"
                  placeholder="S / A / P"
                  value={formDuration}
                  onChange={(e) => setFormDuration(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
              Notizen (optional)
              <input
                id="spell-form-notes"
                type="text"
                placeholder="Kurznotiz oder eigener Vermerk"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Buch (optional)
                <input
                  id="spell-form-book"
                  type="text"
                  placeholder="z. B. GRW"
                  value={formBook}
                  onChange={(e) => setFormBook(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-1 text-[11px] text-app-text-muted">
                Seite (optional)
                <input
                  id="spell-form-page"
                  type="text"
                  placeholder="z. B. 214"
                  value={formPage}
                  onChange={(e) => setFormPage(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs text-app-text"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded border border-app-border-subtle bg-app-surface px-3 py-1.5 text-xs text-app-text-muted hover:text-app-text"
              >
                Abbrechen
              </button>
              <button
                id="spell-form-submit"
                type="submit"
                className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink"
              >
                Speichern
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
