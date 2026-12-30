import { useMemo, useState } from 'react'
import { Minus, Pin, Plus, Search, Trash2 } from 'lucide-react'
import type { QuickDicePool } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import {
  calculateSkillPool,
  getAttributesSkillsData,
  getEffectiveAttributeValue,
  roundClean,
  type AttributeEntry,
  type AttributeKey,
  type SkillEntry,
} from './model'

/**
 * Modul `attributes_skills`:
 * - Oben: Kompaktes Raster aller 12 SR4-Attribute (Basis + optional modifiziert).
 * - Unten: Dynamisch pflegbare Fertigkeiten mit Such-/Filterfunktion,
 *   automatischem Gesamtwürfelpool (Stufe + Attribut) und Pin-Funktion
 *   für die Schnellzugriff-Würfelpools in der linken Core-Spalte.
 */
export function AttributesSkillsModule({
  character,
  onUpdateCharacter,
}: SheetModuleProps) {
  const { attributes, skills } = useMemo(
    () => getAttributesSkillsData(character),
    [character],
  )
  const quickPools = character.quickPools ?? []

  const [search, setSearch] = useState('')
  const [attrFilter, setAttrFilter] = useState<'ALL' | 'UNLINKED' | AttributeKey>('ALL')
  const [showSkillForm, setShowSkillForm] = useState(false)

  const [skillName, setSkillName] = useState('')
  const [skillRating, setSkillRating] = useState('3')
  const [skillAttr, setSkillAttr] = useState<'' | AttributeKey>('')
  const [skillSpec, setSkillSpec] = useState('')
  const [skillBook, setSkillBook] = useState('')
  const [skillPage, setSkillPage] = useState('')

  const filteredSkills = useMemo(() => {
    const query = search.trim().toLowerCase()
    return skills.filter((skill) => {
      if (attrFilter === 'UNLINKED' && skill.linkedAttribute) return false
      if (
        attrFilter !== 'ALL' &&
        attrFilter !== 'UNLINKED' &&
        skill.linkedAttribute !== attrFilter
      ) {
        return false
      }
      if (!query) return true
      return (
        skill.name.toLowerCase().includes(query) ||
        (skill.specialization?.toLowerCase().includes(query) ?? false) ||
        (skill.linkedAttribute?.toLowerCase().includes(query) ?? false) ||
        (skill.book?.toLowerCase().includes(query) ?? false)
      )
    })
  }, [skills, search, attrFilter])

  function commitModuleData(
    nextAttributes: AttributeEntry[],
    nextSkills: SkillEntry[],
    nextQuickPools?: QuickDicePool[],
  ) {
    onUpdateCharacter({
      ...character,
      quickPools: nextQuickPools ?? quickPools,
      modulesData: {
        ...character.modulesData,
        attributesSkills: {
          attributes: nextAttributes,
          skills: nextSkills,
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function updateAttribute(key: AttributeKey, patch: Partial<AttributeEntry>) {
    const nextAttributes = attributes.map((attr) => {
      if (attr.key !== key) return attr
      const merged: AttributeEntry = {
        ...attr,
        ...patch,
      }
      if (patch.augmented === undefined && 'augmented' in patch) {
        delete merged.augmented
      }
      return merged
    })
    commitModuleData(nextAttributes, skills)
  }

  function stepAttributeBase(attr: AttributeEntry, direction: -1 | 1) {
    const step = attr.key === 'ESS' ? 0.5 : 1
    const nextBase = Math.max(0, roundClean(attr.base + direction * step))
    updateAttribute(attr.key, { base: nextBase })
  }

  function handleAddSkill(event: React.FormEvent) {
    event.preventDefault()
    const trimmedName = skillName.trim()
    if (!trimmedName) return

    const parsedRating = Number(skillRating)
    const safeRating = Number.isFinite(parsedRating)
      ? Math.max(0, roundClean(parsedRating))
      : 0

    const newSkill: SkillEntry = {
      id: createId('sk'),
      name: trimmedName,
      rating: safeRating,
      ...(skillAttr ? { linkedAttribute: skillAttr } : {}),
      ...(skillSpec.trim() ? { specialization: skillSpec.trim() } : {}),
      ...(skillBook.trim() ? { book: skillBook.trim() } : {}),
      ...(skillPage.trim() ? { page: skillPage.trim() } : {}),
    }

    commitModuleData(attributes, [newSkill, ...skills])

    setSkillName('')
    setSkillRating('3')
    setSkillAttr('')
    setSkillSpec('')
    setSkillBook('')
    setSkillPage('')
    setShowSkillForm(false)
  }

  function handleUpdateSkillRating(skillId: string, nextRating: number) {
    const safe = Math.max(0, roundClean(nextRating))
    const nextSkills = skills.map((skill) =>
      skill.id === skillId ? { ...skill, rating: safe } : skill,
    )
    commitModuleData(attributes, nextSkills)
  }

  function handleDeleteSkill(skillId: string) {
    commitModuleData(
      attributes,
      skills.filter((skill) => skill.id !== skillId),
    )
  }

  function handleTogglePinSkill(skill: SkillEntry, poolTotal: number) {
    const normalizedName = skill.name.trim().toLowerCase()
    const existingIndex = quickPools.findIndex(
      (entry) => entry.name.trim().toLowerCase() === normalizedName,
    )

    let nextQuickPools: QuickDicePool[]
    if (existingIndex === -1) {
      nextQuickPools = [
        ...quickPools,
        {
          id: createId('qp'),
          name: skill.name,
          pool: poolTotal,
        },
      ]
    } else if (quickPools[existingIndex].pool !== poolTotal) {
      nextQuickPools = quickPools.map((entry, idx) =>
        idx === existingIndex ? { ...entry, pool: poolTotal } : entry,
      )
    } else {
      nextQuickPools = quickPools.filter((_, idx) => idx !== existingIndex)
    }

    onUpdateCharacter({
      ...character,
      quickPools: nextQuickPools,
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Bereich 1: Attribute */}
      <section className="flex flex-col gap-2" aria-labelledby="attr-skills-attrs-heading">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="attr-skills-attrs-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Attribute
          </h3>
          <span className="text-[11px] text-app-text-muted">
            Basis &amp; optional modifiziert (Cyberware/Magie)
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {attributes.map((attr) => {
            const effective = getEffectiveAttributeValue(attr)
            const isEssenceDepleted = attr.key === 'ESS' && effective <= 0
            const step = attr.key === 'ESS' ? 0.1 : 1

            return (
              <div
                key={attr.key}
                id={`attr-card-${attr.key}`}
                className={`wireframe-inset flex flex-col gap-1.5 p-2 ${
                  isEssenceDepleted ? 'border-status-error bg-status-error-bg/60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="min-w-0 leading-tight">
                    <div
                      className={`text-xs font-semibold tracking-wide ${
                        isEssenceDepleted ? 'text-status-error' : 'text-app-text'
                      }`}
                    >
                      {attr.key}
                    </div>
                    <div className="truncate text-[10px] text-app-text-muted">
                      {attr.label}
                    </div>
                  </div>
                  {attr.augmented !== undefined && (
                    <span
                      title="Effektiver modifizierter Wert"
                      className="tabular-nums shrink-0 rounded border border-app-accent/60 bg-app-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-app-accent"
                    >
                      ({attr.augmented})
                    </span>
                  )}
                </div>

                {/* Basiswert-Steuerung */}
                <div className="flex items-center gap-1">
                  <button
                    id={`attr-${attr.key}-dec`}
                    type="button"
                    onClick={() => stepAttributeBase(attr, -1)}
                    aria-label={`${attr.label} verringern`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent hover:text-app-accent"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    id={`attr-${attr.key}-base`}
                    type="number"
                    min={0}
                    step={step}
                    aria-label={`${attr.label} Basiswert`}
                    value={attr.base}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      if (Number.isFinite(val)) {
                        updateAttribute(attr.key, { base: Math.max(0, roundClean(val)) })
                      }
                    }}
                    className={`tabular-nums min-w-0 flex-1 rounded border border-app-border-subtle bg-app-bg px-1 py-1 text-center text-sm font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                      isEssenceDepleted ? 'text-status-error' : 'text-app-text'
                    }`}
                  />
                  <button
                    id={`attr-${attr.key}-inc`}
                    type="button"
                    onClick={() => stepAttributeBase(attr, 1)}
                    aria-label={`${attr.label} erhöhen`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent hover:text-app-accent"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                {/* Optionaler modifizierter Wert */}
                <label className="flex items-center justify-between gap-1.5 text-[10px] text-app-text-muted">
                  <span>Mod.</span>
                  <input
                    id={`attr-${attr.key}-aug`}
                    type="number"
                    min={0}
                    step={step}
                    placeholder="—"
                    aria-label={`${attr.label} modifizierter Wert`}
                    value={attr.augmented ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      if (raw === '') {
                        updateAttribute(attr.key, { augmented: undefined })
                        return
                      }
                      const val = Number(raw)
                      if (Number.isFinite(val)) {
                        updateAttribute(attr.key, {
                          augmented: Math.max(0, roundClean(val)),
                        })
                      }
                    }}
                    className="tabular-nums w-14 rounded border border-app-border-subtle bg-app-bg px-1 py-0.5 text-center text-[11px] text-app-accent placeholder:text-app-text-muted/50"
                  />
                </label>
              </div>
            )
          })}
        </div>
      </section>

      {/* Bereich 2: Fertigkeiten */}
      <section
        className="flex flex-col gap-2.5 border-t border-app-border-subtle pt-3"
        aria-labelledby="attr-skills-skills-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="attr-skills-skills-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Fertigkeiten ({skills.length})
          </h3>
          <button
            id="skills-toggle-form"
            type="button"
            onClick={() => setShowSkillForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink transition-opacity hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showSkillForm ? 'Abbrechen' : 'Fertigkeit'}
          </button>
        </div>

        {showSkillForm && (
          <form
            id="skills-add-form"
            onSubmit={handleAddSkill}
            className="wireframe-inset flex flex-col gap-2.5 p-3"
            aria-label="Neue Fertigkeit anlegen"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs text-app-text-muted sm:col-span-2">
                Name
                <input
                  id="skill-form-name"
                  type="text"
                  required
                  placeholder="z. B. Wahrnehmung, Pistolen"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-app-text-muted">
                Stufe
                <input
                  id="skill-form-rating"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={skillRating}
                  onChange={(e) => setSkillRating(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs text-app-text-muted">
                Verknüpftes Attribut (optional)
                <select
                  id="skill-form-attr"
                  value={skillAttr}
                  onChange={(e) => setSkillAttr(e.target.value as '' | AttributeKey)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                >
                  <option value="">Kein Attribut</option>
                  {attributes.map((attr) => (
                    <option key={attr.key} value={attr.key}>
                      {attr.key} – {attr.label} ({getEffectiveAttributeValue(attr)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-app-text-muted">
                Spezialisierung (optional)
                <input
                  id="skill-form-spec"
                  type="text"
                  placeholder="z. B. Sehen, Halbautomatik"
                  value={skillSpec}
                  onChange={(e) => setSkillSpec(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-app-text-muted">
                Buch (optional)
                <input
                  id="skill-form-book"
                  type="text"
                  placeholder="z. B. GRW"
                  value={skillBook}
                  onChange={(e) => setSkillBook(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-app-text-muted">
                Seite (optional)
                <input
                  id="skill-form-page"
                  type="text"
                  placeholder="z. B. 122"
                  value={skillPage}
                  onChange={(e) => setSkillPage(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-0.5">
              <button
                id="skill-form-cancel"
                type="button"
                onClick={() => setShowSkillForm(false)}
                className="rounded border border-app-border px-2.5 py-1.5 text-xs text-app-text-muted hover:text-app-text"
              >
                Abbrechen
              </button>
              <button
                id="skill-form-submit"
                type="submit"
                className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
              >
                Fertigkeit speichern
              </button>
            </div>
          </form>
        )}

        {/* Suche & Attribut-Filter */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-app-text-muted"
              aria-hidden="true"
            />
            <input
              id="skills-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Fertigkeiten durchsuchen…"
              className="w-full rounded border border-app-border-subtle bg-app-surface-muted py-1.5 pl-8 pr-3 text-sm text-app-text placeholder:text-app-text-muted/60 focus:border-app-accent"
            />
          </div>

          <label htmlFor="skills-attr-filter" className="sr-only">
            Nach Attribut filtern
          </label>
          <select
            id="skills-attr-filter"
            value={attrFilter}
            onChange={(e) =>
              setAttrFilter(e.target.value as 'ALL' | 'UNLINKED' | AttributeKey)
            }
            className="rounded border border-app-border-subtle bg-app-surface-muted px-2.5 py-1.5 text-xs font-medium text-app-text focus:border-app-accent sm:w-40"
          >
            <option value="ALL">Alle Attribute</option>
            <option value="UNLINKED">Ohne Attribut</option>
            {attributes.map((attr) => (
              <option key={attr.key} value={attr.key}>
                {attr.key} ({attr.label})
              </option>
            ))}
          </select>
        </div>

        {/* Fertigkeitenliste */}
        {filteredSkills.length === 0 ? (
          <div className="wireframe-inset px-3 py-5 text-center text-sm text-app-text-muted">
            {skills.length === 0
              ? 'Noch keine Fertigkeiten angelegt.'
              : 'Keine Fertigkeiten für diesen Filter gefunden.'}
          </div>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Fertigkeitenliste">
            {filteredSkills.map((skill) => {
              const { total, attributeValue } = calculateSkillPool(skill, attributes)
              const overCreationCap = character.mode === 'CREATION' && skill.rating > 6
              const pinnedEntry = quickPools.find(
                (entry) =>
                  entry.name.trim().toLowerCase() === skill.name.trim().toLowerCase(),
              )
              const isPinned = Boolean(pinnedEntry)
              const isPinOutdated = isPinned && pinnedEntry?.pool !== total

              return (
                <li
                  key={skill.id}
                  id={`skill-row-${skill.id}`}
                  className={`wireframe-inset flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${
                    overCreationCap ? 'border-status-warn/70 bg-status-warn-bg/40' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="break-words text-sm font-medium text-app-text">
                        {skill.name}
                      </span>
                      {skill.specialization && (
                        <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-[11px] text-app-text-muted">
                          +2 {skill.specialization}
                        </span>
                      )}
                      {overCreationCap && (
                        <span className="rounded border border-status-warn/60 bg-status-warn-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-status-warn">
                          &gt; 6
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-app-text-muted">
                      {skill.linkedAttribute && attributeValue !== null && (
                        <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 font-mono text-app-text">
                          {skill.linkedAttribute} ({attributeValue})
                        </span>
                      )}
                      {(skill.book || skill.page) && (
                        <span className="rounded border border-app-border-subtle px-1.5 py-0.5">
                          {[skill.book, skill.page ? `S. ${skill.page}` : '']
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {/* Stufe direkt editierbar */}
                    <div className="flex items-center gap-1">
                      <button
                        id={`skill-${skill.id}-dec`}
                        type="button"
                        onClick={() => handleUpdateSkillRating(skill.id, skill.rating - 1)}
                        aria-label={`Stufe von ${skill.name} verringern`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <span
                        id={`skill-${skill.id}-rating`}
                        className={`tabular-nums min-w-6 text-center text-sm font-semibold ${
                          overCreationCap ? 'text-status-warn' : 'text-app-text'
                        }`}
                      >
                        {skill.rating}
                      </span>
                      <button
                        id={`skill-${skill.id}-inc`}
                        type="button"
                        onClick={() => handleUpdateSkillRating(skill.id, skill.rating + 1)}
                        aria-label={`Stufe von ${skill.name} erhöhen`}
                        title="Stufe erhöhen (keine harte Sperre)"
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Gesamtwürfelpool */}
                    <span
                      id={`skill-${skill.id}-pool`}
                      title={
                        attributeValue !== null
                          ? `Pool: ${skill.rating} + ${attributeValue} (${skill.linkedAttribute})`
                          : `Stufe: ${skill.rating} (kein Attribut verknüpft)`
                      }
                      className={`tabular-nums min-w-[3.25rem] rounded border px-2 py-1 text-center text-xs font-semibold ${
                        attributeValue !== null
                          ? 'border-app-accent/60 bg-app-accent-soft text-app-accent'
                          : 'border-app-border-subtle bg-app-bg text-app-text-muted'
                      }`}
                    >
                      {total} W
                    </span>

                    {/* Pin an Schnellzugriff-Würfelpools */}
                    <button
                      id={`skill-${skill.id}-pin`}
                      type="button"
                      onClick={() => handleTogglePinSkill(skill, total)}
                      aria-pressed={isPinned}
                      aria-label={
                        isPinOutdated
                          ? `Würfelpool „${skill.name}“ auf ${total} W aktualisieren`
                          : isPinned
                            ? `„${skill.name}“ aus Schnellzugriff entfernen`
                            : `„${skill.name}“ (${total} W) in Schnellzugriff anpinnen`
                      }
                      title={
                        isPinOutdated
                          ? `Im Schnellzugriff auf ${total} W aktualisieren`
                          : isPinned
                            ? 'Aus Würfelpools lösen'
                            : 'Als Würfelpool anpinnen'
                      }
                      className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                        isPinned
                          ? isPinOutdated
                            ? 'border-status-warn bg-status-warn-bg text-status-warn'
                            : 'border-app-accent bg-app-accent-soft text-app-accent'
                          : 'border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      id={`skill-${skill.id}-delete`}
                      type="button"
                      onClick={() => handleDeleteSkill(skill.id)}
                      aria-label={`Fertigkeit „${skill.name}“ löschen`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded p-1 text-app-text-muted transition-colors hover:bg-app-surface-hover hover:text-status-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
