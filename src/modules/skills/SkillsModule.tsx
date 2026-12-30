import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit3,
  Minus,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { QuickDicePool } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import {
  CORE_ATTRIBUTE_KEYS,
  getAttributesData,
  getEffectiveAttribute,
  roundAttr,
  type CoreAttributeKey,
} from '../attributes/model'
import {
  calculateSkillDicePool,
  getSkillsData,
  isSkillGroupBroken,
  recomputeGroupsBrokenState,
  type SkillGroup,
  type SkillItem,
} from './model'

/**
 * Modul `skills` (Bereich Mensch):
 * - Suchfeld + Toggle „Nur gelernte (Stufe ≥ 1)“ (im CAREER-Modus standardmäßig aktiv).
 * - Einklappbare Fertigkeitsgruppen (Akkordeons) mit Bruch-Erkennung.
 * - Separater Bereich „Einzelfertigkeiten“ mit Live-Poolberechnung und QuickPool-Pin.
 */
export function SkillsModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const skillsData = useMemo(() => getSkillsData(character), [character])
  const attributesData = useMemo(() => getAttributesData(character), [character])
  const quickPools = character.quickPools ?? []

  const [search, setSearch] = useState('')
  const [onlyLearnedOverride, setOnlyLearnedOverride] = useState<{
    mode: typeof character.mode
    value: boolean
  } | null>(null)
  const onlyLearned =
    onlyLearnedOverride && onlyLearnedOverride.mode === character.mode
      ? onlyLearnedOverride.value
      : character.mode === 'CAREER'
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createMode, setCreateMode] = useState<'skill' | 'group'>('skill')

  // Formular für neue Fertigkeit
  const [skillName, setSkillName] = useState('')
  const [skillRating, setSkillRating] = useState('3')
  const [skillAttr, setSkillAttr] = useState<CoreAttributeKey>('GES')
  const [skillGroupId, setSkillGroupId] = useState('')
  const [skillSpec, setSkillSpec] = useState('')
  const [skillBook, setSkillBook] = useState('')
  const [skillPage, setSkillPage] = useState('')

  // Formular für neue Gruppe
  const [groupName, setGroupName] = useState('')
  const [groupRating, setGroupRating] = useState('2')

  // Inline-Bearbeitung einer einzelnen Fertigkeit (z. B. Spezialisierung)
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null)
  const [editSpec, setEditSpec] = useState('')
  const [editAttr, setEditAttr] = useState<CoreAttributeKey>('GES')
  const [editGroupId, setEditGroupId] = useState('')

  function commitSkills(
    nextGroups: SkillGroup[],
    nextItems: SkillItem[],
    nextQuickPools?: QuickDicePool[],
  ) {
    const recomputed = recomputeGroupsBrokenState(nextGroups, nextItems)
    onUpdateCharacter({
      ...character,
      quickPools: nextQuickPools ?? quickPools,
      modulesData: {
        ...character.modulesData,
        skills: {
          groups: recomputed,
          items: nextItems,
        },
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function handleStepGroup(group: SkillGroup, direction: -1 | 1) {
    const nextRating = Math.max(0, roundAttr(group.rating + direction))
    const members = skillsData.items.filter((item) => item.groupId === group.id)
    const broken = isSkillGroupBroken(group, members)

    const nextGroups = skillsData.groups.map((g) =>
      g.id === group.id ? { ...g, rating: nextRating } : g,
    )
    // Wenn die Gruppe intakt ist, steigen alle Gruppenfertigkeiten synchron mit.
    const nextItems = broken
      ? skillsData.items
      : skillsData.items.map((item) =>
          item.groupId === group.id ? { ...item, rating: nextRating } : item,
        )

    commitSkills(nextGroups, nextItems)
  }

  function handleAlignGroup(group: SkillGroup) {
    const nextItems = skillsData.items.map((item) =>
      item.groupId === group.id
        ? {
            id: item.id,
            name: item.name,
            groupId: item.groupId,
            rating: group.rating,
            linkedAttribute: item.linkedAttribute,
            ...(item.book ? { book: item.book } : {}),
            ...(item.page ? { page: item.page } : {}),
          }
        : item,
    )
    commitSkills(skillsData.groups, nextItems)
  }

  function handleDeleteGroup(groupId: string) {
    const nextGroups = skillsData.groups.filter((g) => g.id !== groupId)
    const nextItems = skillsData.items.map((item) => {
      if (item.groupId !== groupId) return item
      const detached: SkillItem = {
        id: item.id,
        name: item.name,
        rating: item.rating,
        linkedAttribute: item.linkedAttribute,
        ...(item.specialization ? { specialization: item.specialization } : {}),
        ...(item.book ? { book: item.book } : {}),
        ...(item.page ? { page: item.page } : {}),
      }
      return detached
    })
    commitSkills(nextGroups, nextItems)
  }

  function handleStepSkill(skill: SkillItem, direction: -1 | 1) {
    const nextRating = Math.max(0, roundAttr(skill.rating + direction))
    const nextItems = skillsData.items.map((item) =>
      item.id === skill.id ? { ...item, rating: nextRating } : item,
    )
    commitSkills(skillsData.groups, nextItems)
  }

  function handleDeleteSkill(skillId: string) {
    commitSkills(
      skillsData.groups,
      skillsData.items.filter((item) => item.id !== skillId),
    )
  }

  function startEditSkill(skill: SkillItem) {
    setEditingSkillId(skill.id)
    setEditSpec(skill.specialization ?? '')
    setEditAttr(skill.linkedAttribute)
    setEditGroupId(skill.groupId ?? '')
  }

  function handleSaveEditSkill(event: React.FormEvent, skill: SkillItem) {
    event.preventDefault()
    const nextItems = skillsData.items.map((item) => {
      if (item.id !== skill.id) return item
      const spec = editSpec.trim()
      return {
        id: item.id,
        name: item.name,
        rating: item.rating,
        linkedAttribute: editAttr,
        ...(editGroupId ? { groupId: editGroupId } : {}),
        ...(spec ? { specialization: spec } : {}),
        ...(item.book ? { book: item.book } : {}),
        ...(item.page ? { page: item.page } : {}),
      }
    })
    commitSkills(skillsData.groups, nextItems)
    setEditingSkillId(null)
  }

  function handleTogglePin(skill: SkillItem, pool: number) {
    const norm = skill.name.trim().toLowerCase()
    const idx = quickPools.findIndex((p) => p.name.trim().toLowerCase() === norm)
    let nextPools: QuickDicePool[]
    if (idx === -1) {
      nextPools = [...quickPools, { id: createId('qp'), name: skill.name, pool }]
    } else if (quickPools[idx].pool !== pool) {
      nextPools = quickPools.map((p, i) => (i === idx ? { ...p, pool } : p))
    } else {
      nextPools = quickPools.filter((_, i) => i !== idx)
    }
    onUpdateCharacter({
      ...character,
      quickPools: nextPools,
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function handleCreateSkill(event: React.FormEvent) {
    event.preventDefault()
    const name = skillName.trim()
    if (!name) return
    const parsed = Number(skillRating)
    const safeRating = Number.isFinite(parsed) ? Math.max(0, roundAttr(parsed)) : 0

    const newItem: SkillItem = {
      id: createId('sk'),
      name,
      rating: safeRating,
      linkedAttribute: skillAttr,
      ...(skillGroupId ? { groupId: skillGroupId } : {}),
      ...(skillSpec.trim() ? { specialization: skillSpec.trim() } : {}),
      ...(skillBook.trim() ? { book: skillBook.trim() } : {}),
      ...(skillPage.trim() ? { page: skillPage.trim() } : {}),
    }

    if (skillGroupId) {
      setExpandedGroups((prev) => ({ ...prev, [skillGroupId]: true }))
    }
    commitSkills(skillsData.groups, [...skillsData.items, newItem])
    setSkillName('')
    setSkillRating('3')
    setSkillGroupId('')
    setSkillSpec('')
    setSkillBook('')
    setSkillPage('')
    setShowCreateForm(false)
  }

  function handleCreateGroup(event: React.FormEvent) {
    event.preventDefault()
    const name = groupName.trim()
    if (!name) return
    const parsed = Number(groupRating)
    const safeRating = Number.isFinite(parsed) ? Math.max(0, roundAttr(parsed)) : 0
    const newGroup: SkillGroup = {
      id: createId('sg'),
      name,
      rating: safeRating,
    }
    commitSkills([...skillsData.groups, newGroup], skillsData.items)
    setExpandedGroups((prev) => ({ ...prev, [newGroup.id]: true }))
    setGroupName('')
    setGroupRating('2')
    setShowCreateForm(false)
  }

  function matchesQuery(skill: SkillItem, query: string): boolean {
    if (!query) return true
    return (
      skill.name.toLowerCase().includes(query) ||
      skill.linkedAttribute.toLowerCase().includes(query) ||
      (skill.specialization?.toLowerCase().includes(query) ?? false) ||
      (skill.book?.toLowerCase().includes(query) ?? false)
    )
  }

  const query = search.trim().toLowerCase()

  const visibleGroups = useMemo(() => {
    return skillsData.groups.filter((group) => {
      if (onlyLearned && group.rating < 1) {
        const hasLearnedMember = skillsData.items.some(
          (item) => item.groupId === group.id && item.rating >= 1,
        )
        if (!hasLearnedMember) return false
      }
      if (!query) return true
      if (group.name.toLowerCase().includes(query)) return true
      return skillsData.items.some(
        (item) => item.groupId === group.id && matchesQuery(item, query),
      )
    })
  }, [skillsData.groups, skillsData.items, onlyLearned, query])

  const ungroupedSkills = useMemo(() => {
    return skillsData.items.filter((skill) => {
      if (skill.groupId) return false
      if (onlyLearned && skill.rating < 1) return false
      return matchesQuery(skill, query)
    })
  }, [skillsData.items, onlyLearned, query])

  function renderSkillRow(skill: SkillItem) {
    const { pool, attrEffective } = calculateSkillDicePool(skill, attributesData.items)
    const isEditing = editingSkillId === skill.id
    const overCreationCap = character.mode === 'CREATION' && skill.rating > 6
    const pinned = quickPools.find(
      (p) => p.name.trim().toLowerCase() === skill.name.trim().toLowerCase(),
    )
    const isPinned = Boolean(pinned)
    const isOutdated = isPinned && pinned?.pool !== pool

    return (
      <li
        key={skill.id}
        id={`skill-row-${skill.id}`}
        className={`wireframe-inset flex flex-col gap-2 px-2.5 py-2 ${
          overCreationCap ? 'border-status-warn/70 bg-status-warn-bg/40' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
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
                <span className="rounded border border-status-warn/60 bg-status-warn-bg px-1.5 py-0.5 text-[10px] font-semibold text-status-warn">
                  &gt; 6
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-app-text-muted">
              <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 font-mono text-app-text">
                {skill.linkedAttribute} ({attrEffective})
              </span>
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
            <div className="flex items-center gap-1">
              <button
                id={`skill-dec-${skill.id}`}
                type="button"
                onClick={() => handleStepSkill(skill, -1)}
                aria-label={`Stufe von ${skill.name} verringern`}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span
                id={`skill-rating-${skill.id}`}
                className={`tabular-nums min-w-5 text-center text-sm font-semibold ${
                  overCreationCap ? 'text-status-warn' : 'text-app-text'
                }`}
              >
                {skill.rating}
              </span>
              <button
                id={`skill-inc-${skill.id}`}
                type="button"
                onClick={() => handleStepSkill(skill, 1)}
                aria-label={`Stufe von ${skill.name} erhöhen`}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            <span
              id={`skill-pool-${skill.id}`}
              title={`Gesamtpool: ${skill.rating} + ${attrEffective} (${skill.linkedAttribute})`}
              className="tabular-nums min-w-[3.25rem] rounded border border-app-accent/60 bg-app-accent-soft px-2 py-1 text-center text-xs font-semibold text-app-accent"
            >
              {pool} W
            </span>

            <button
              id={`skill-edit-${skill.id}`}
              type="button"
              onClick={() => (isEditing ? setEditingSkillId(null) : startEditSkill(skill))}
              aria-label={`Fertigkeit „${skill.name}“ bearbeiten`}
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              id={`skill-pin-${skill.id}`}
              type="button"
              onClick={() => handleTogglePin(skill, pool)}
              aria-pressed={isPinned}
              title={
                isOutdated
                  ? `Pool im Schnellzugriff auf ${pool} W aktualisieren`
                  : isPinned
                    ? 'Aus Würfelpools lösen'
                    : 'Als Würfelpool anpinnen'
              }
              className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                isPinned
                  ? isOutdated
                    ? 'border-status-warn bg-status-warn-bg text-status-warn'
                    : 'border-app-accent bg-app-accent-soft text-app-accent'
                  : 'border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent'
              }`}
            >
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              id={`skill-delete-${skill.id}`}
              type="button"
              onClick={() => handleDeleteSkill(skill.id)}
              aria-label={`Fertigkeit „${skill.name}“ löschen`}
              className="inline-flex h-7 w-7 items-center justify-center rounded p-1 text-app-text-muted hover:bg-app-surface-hover hover:text-status-error"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {isEditing && (
          <form
            onSubmit={(e) => handleSaveEditSkill(e, skill)}
            className="grid grid-cols-1 gap-2 border-t border-app-border-subtle pt-2 sm:grid-cols-3"
          >
            <input
              id={`skill-edit-spec-${skill.id}`}
              type="text"
              placeholder="Spezialisierung (optional)"
              value={editSpec}
              onChange={(e) => setEditSpec(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text placeholder:text-app-text-muted/60"
            />
            <select
              id={`skill-edit-attr-${skill.id}`}
              value={editAttr}
              onChange={(e) => setEditAttr(e.target.value as CoreAttributeKey)}
              className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
            >
              {CORE_ATTRIBUTE_KEYS.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <select
                id={`skill-edit-group-${skill.id}`}
                value={editGroupId}
                onChange={(e) => setEditGroupId(e.target.value)}
                className="min-w-0 flex-1 rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              >
                <option value="">Einzeln</option>
                {skillsData.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button
                id={`skill-edit-save-${skill.id}`}
                type="submit"
                aria-label="Speichern"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setEditingSkillId(null)}
                aria-label="Abbrechen"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </li>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Kopfzeile: Suche, Nur-gelernte-Toggle & Anlegen-Button */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-app-text-muted"
              aria-hidden="true"
            />
            <input
              id="skills-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Fertigkeiten oder Gruppen suchen…"
              className="w-full rounded border border-app-border-subtle bg-app-surface-muted py-1.5 pl-8 pr-3 text-sm text-app-text placeholder:text-app-text-muted/60 focus:border-app-accent"
            />
          </div>

          <button
            id="skills-toggle-create"
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded border border-app-accent bg-app-accent px-2.5 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showCreateForm ? 'Abbrechen' : 'Fertigkeit / Gruppe'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            id="skills-only-learned"
            type="button"
            aria-pressed={onlyLearned}
            onClick={() =>
              setOnlyLearnedOverride({ mode: character.mode, value: !onlyLearned })
            }
            className={`inline-flex items-center gap-2 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
              onlyLearned
                ? 'border-app-accent bg-app-accent-soft text-app-accent'
                : 'border-app-border-subtle bg-app-surface-muted text-app-text-muted hover:text-app-text'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full border ${
                onlyLearned
                  ? 'border-app-accent bg-app-accent'
                  : 'border-app-border bg-app-bg'
              }`}
              aria-hidden="true"
            />
            Nur gelernte (Stufe ≥ 1)
          </button>
          <span className="text-[11px] text-app-text-muted">
            {skillsData.groups.length} Gruppen · {skillsData.items.length} Fertigkeiten
          </span>
        </div>
      </div>

      {/* Inline-Formular: Neue Fertigkeit oder Gruppe */}
      {showCreateForm && (
        <div className="wireframe-inset flex flex-col gap-2.5 p-3">
          <div className="inline-grid grid-cols-2 gap-1 rounded border border-app-border bg-app-bg p-0.5">
            <button
              id="skills-create-mode-skill"
              type="button"
              onClick={() => setCreateMode('skill')}
              className={
                createMode === 'skill'
                  ? 'rounded bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink'
                  : 'rounded px-2.5 py-1 text-xs font-medium text-app-text-muted hover:text-app-text'
              }
            >
              Fertigkeit
            </button>
            <button
              id="skills-create-mode-group"
              type="button"
              onClick={() => setCreateMode('group')}
              className={
                createMode === 'group'
                  ? 'rounded bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink'
                  : 'rounded px-2.5 py-1 text-xs font-medium text-app-text-muted hover:text-app-text'
              }
            >
              Gruppe
            </button>
          </div>

          {createMode === 'skill' ? (
            <form onSubmit={handleCreateSkill} className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  id="skill-create-name"
                  type="text"
                  required
                  placeholder="Name der Fertigkeit"
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60 sm:col-span-2"
                />
                <input
                  id="skill-create-rating"
                  type="number"
                  min={0}
                  step={1}
                  required
                  aria-label="Stufe"
                  value={skillRating}
                  onChange={(e) => setSkillRating(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  id="skill-create-attr"
                  value={skillAttr}
                  onChange={(e) => setSkillAttr(e.target.value as CoreAttributeKey)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                >
                  {CORE_ATTRIBUTE_KEYS.map((key) => {
                    const attr = attributesData.items.find((a) => a.key === key)
                    const eff = attr ? getEffectiveAttribute(attr) : 0
                    return (
                      <option key={key} value={key}>
                        {key} ({eff})
                      </option>
                    )
                  })}
                </select>

                <select
                  id="skill-create-group"
                  value={skillGroupId}
                  onChange={(e) => setSkillGroupId(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                >
                  <option value="">Keine Gruppe (Einzelfertigkeit)</option>
                  {skillsData.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      Gruppe: {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  id="skill-create-spec"
                  type="text"
                  placeholder="Spezialisierung (optional)"
                  value={skillSpec}
                  onChange={(e) => setSkillSpec(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
                />
                <input
                  id="skill-create-book"
                  type="text"
                  placeholder="Buch (optional)"
                  value={skillBook}
                  onChange={(e) => setSkillBook(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
                />
                <input
                  id="skill-create-page"
                  type="text"
                  placeholder="Seite (optional)"
                  value={skillPage}
                  onChange={(e) => setSkillPage(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-xs text-app-text placeholder:text-app-text-muted/60"
                />
              </div>

              <div className="flex justify-end">
                <button
                  id="skill-create-submit"
                  type="submit"
                  className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
                >
                  Fertigkeit speichern
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleCreateGroup} className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  id="group-create-name"
                  type="text"
                  required
                  placeholder="Gruppenname (z. B. Feuerwaffen)"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60 sm:col-span-2"
                />
                <input
                  id="group-create-rating"
                  type="number"
                  min={0}
                  step={1}
                  required
                  aria-label="Gruppenstufe"
                  value={groupRating}
                  onChange={(e) => setGroupRating(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
                />
              </div>
              <div className="flex justify-end">
                <button
                  id="group-create-submit"
                  type="submit"
                  className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
                >
                  Gruppe anlegen
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Fertigkeitsgruppen (Akkordeons) */}
      <section className="flex flex-col gap-2" aria-labelledby="skills-groups-heading">
        <h3
          id="skills-groups-heading"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Fertigkeitsgruppen ({visibleGroups.length})
        </h3>

        {visibleGroups.length === 0 ? (
          <div className="wireframe-inset px-3 py-3 text-xs text-app-text-muted">
            Keine passenden Fertigkeitsgruppen.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visibleGroups.map((group) => {
              const allMembers = skillsData.items.filter((item) => item.groupId === group.id)
              const filteredMembers = allMembers.filter((member) => {
                if (onlyLearned && member.rating < 1 && group.rating < 1) return false
                if (!query) return true
                if (group.name.toLowerCase().includes(query)) return true
                return matchesQuery(member, query)
              })
              const broken = isSkillGroupBroken(group, allMembers)
              const isExpanded = Boolean(expandedGroups[group.id])

              return (
                <div
                  key={group.id}
                  id={`skill-group-${group.id}`}
                  className={`rounded-md border bg-app-surface-muted ${
                    broken ? 'border-status-warn/70' : 'border-app-border-subtle'
                  }`}
                >
                  {/* Akkordeon-Kopf */}
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <button
                      id={`skill-group-toggle-${group.id}`}
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedGroups((prev) => ({
                          ...prev,
                          [group.id]: !prev[group.id],
                        }))
                      }
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-app-accent" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-app-text-muted" aria-hidden="true" />
                      )}
                      <span className="truncate text-sm font-semibold text-app-text">
                        {group.name}
                      </span>
                      <span className="text-xs text-app-text-muted">({allMembers.length})</span>
                      {broken && (
                        <span className="shrink-0 rounded border border-status-warn/60 bg-status-warn-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-status-warn">
                          Aufgebrochen
                        </span>
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        id={`skill-group-dec-${group.id}`}
                        type="button"
                        onClick={() => handleStepGroup(group, -1)}
                        aria-label={`Gruppenstufe von ${group.name} verringern`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <span
                        id={`skill-group-rating-${group.id}`}
                        className="tabular-nums min-w-6 text-center text-sm font-semibold text-app-text"
                      >
                        {group.rating}
                      </span>
                      <button
                        id={`skill-group-inc-${group.id}`}
                        type="button"
                        onClick={() => handleStepGroup(group, 1)}
                        aria-label={`Gruppenstufe von ${group.name} erhöhen`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Ausgeklappter Inhalt */}
                  {isExpanded && (
                    <div className="flex flex-col gap-2 border-t border-app-border-subtle bg-app-bg/40 p-2.5">
                      {filteredMembers.length === 0 ? (
                        <div className="text-xs text-app-text-muted">
                          Keine Fertigkeiten in dieser Gruppe.
                        </div>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {filteredMembers.map((member) => renderSkillRow(member))}
                        </ul>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            id={`skill-group-add-member-${group.id}`}
                            type="button"
                            onClick={() => {
                              setCreateMode('skill')
                              setSkillGroupId(group.id)
                              setSkillRating(String(group.rating))
                              setShowCreateForm(true)
                            }}
                            className="inline-flex items-center gap-1 rounded border border-app-border-subtle bg-app-surface px-2 py-1 text-[11px] text-app-text hover:border-app-accent hover:text-app-accent"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                            Fertigkeit
                          </button>
                          {broken && (
                            <button
                              id={`skill-group-align-${group.id}`}
                              type="button"
                              onClick={() => handleAlignGroup(group)}
                              className="rounded border border-status-warn/60 bg-status-warn-bg px-2 py-1 text-[11px] font-medium text-status-warn hover:opacity-90"
                            >
                              Gruppe angleichen
                            </button>
                          )}
                        </div>
                        <button
                          id={`skill-group-delete-${group.id}`}
                          type="button"
                          onClick={() => handleDeleteGroup(group.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-app-text-muted hover:text-status-error"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          Gruppe lösen
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Einzelfertigkeiten */}
      <section
        className="flex flex-col gap-2 border-t border-app-border-subtle pt-3"
        aria-labelledby="skills-single-heading"
      >
        <h3
          id="skills-single-heading"
          className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
        >
          Einzelfertigkeiten ({ungroupedSkills.length})
        </h3>

        {ungroupedSkills.length === 0 ? (
          <div className="wireframe-inset px-3 py-4 text-center text-xs text-app-text-muted">
            Keine Einzelfertigkeiten für diesen Filter vorhanden.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">{ungroupedSkills.map(renderSkillRow)}</ul>
        )}
      </section>
    </div>
  )
}
