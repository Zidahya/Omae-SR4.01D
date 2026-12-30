import type { Character } from '../../types/character'
import {
  getEffectiveAttribute,
  isCoreAttributeKey,
  roundAttr,
  type AttributeItem,
  type CoreAttributeKey,
} from '../attributes/model'

export interface SkillGroup {
  id: string
  name: string        // z. B. "Feuerwaffen", "Heimlichkeit", "Athletik", "Einfluss"
  rating: number      // Gruppenstufe (0 = nicht als Gruppe gesteigert)
  isBroken?: boolean  // true, wenn eine einzelne Fertigkeit abweicht
}

export interface SkillItem {
  id: string
  name: string
  groupId?: string    // optional; leer = Einzelfertigkeit
  rating: number
  linkedAttribute: CoreAttributeKey
  specialization?: string
  book?: string
  page?: string
}

export interface SkillsModuleData {
  groups: SkillGroup[]
  items: SkillItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeSkillGroup(raw: unknown): SkillGroup | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.max(0, roundAttr(raw.rating))
      : 0
  return {
    id: raw.id,
    name: raw.name,
    rating,
    ...(raw.isBroken === true ? { isBroken: true } : {}),
  }
}

function normalizeSkillItem(raw: unknown): SkillItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.max(0, roundAttr(raw.rating))
      : 0
  const linkedAttribute: CoreAttributeKey =
    typeof raw.linkedAttribute === 'string' && isCoreAttributeKey(raw.linkedAttribute)
      ? raw.linkedAttribute
      : 'INT'

  return {
    id: raw.id,
    name: raw.name,
    ...(typeof raw.groupId === 'string' && raw.groupId ? { groupId: raw.groupId } : {}),
    rating,
    linkedAttribute,
    ...(typeof raw.specialization === 'string' && raw.specialization.trim()
      ? { specialization: raw.specialization.trim() }
      : {}),
    ...(typeof raw.book === 'string' && raw.book.trim() ? { book: raw.book.trim() } : {}),
    ...(typeof raw.page === 'string' && raw.page.trim() ? { page: raw.page.trim() } : {}),
  }
}

/**
 * Prüft, ob eine gesteigerte Fertigkeitsgruppe (rating > 0) aufgebrochen ist:
 * Sobald eine Gruppenfertigkeit eine abweichende Stufe oder eine Spezialisierung hat.
 */
export function isSkillGroupBroken(
  group: SkillGroup,
  groupMembers: SkillItem[],
): boolean {
  if (group.rating <= 0) return false
  if (group.isBroken) return true
  return groupMembers.some(
    (member) =>
      member.rating !== group.rating ||
      Boolean(member.specialization && member.specialization.trim().length > 0),
  )
}

/**
 * Berechnet `isBroken` für alle Gruppen anhand ihrer zugeordneten Fertigkeiten neu.
 */
export function recomputeGroupsBrokenState(
  groups: SkillGroup[],
  items: SkillItem[],
): SkillGroup[] {
  return groups.map((group) => {
    if (group.rating <= 0) {
      return { id: group.id, name: group.name, rating: group.rating }
    }
    const members = items.filter((item) => item.groupId === group.id)
    const broken = members.some(
      (member) =>
        member.rating !== group.rating ||
        Boolean(member.specialization && member.specialization.trim().length > 0),
    )
    return broken
      ? { id: group.id, name: group.name, rating: group.rating, isBroken: true }
      : { id: group.id, name: group.name, rating: group.rating }
  })
}

/**
 * Liest `modulesData.skills`. Fällt für ältere Charaktere auf
 * `modulesData.attributesSkills.skills` zurück (ohne Gruppen).
 */
export function readStoredSkillsData(character: Character): SkillsModuleData | null {
  const raw = character.modulesData?.skills
  if (isRecord(raw)) {
    const groups = Array.isArray(raw.groups)
      ? raw.groups
          .map(normalizeSkillGroup)
          .filter((item): item is SkillGroup => item !== null)
      : []
    const items = Array.isArray(raw.items)
      ? raw.items
          .map(normalizeSkillItem)
          .filter((item): item is SkillItem => item !== null)
      : []
    return { groups, items }
  }

  const legacy = character.modulesData?.attributesSkills
  if (isRecord(legacy) && Array.isArray(legacy.skills)) {
    const items = legacy.skills
      .map(normalizeSkillItem)
      .filter((item): item is SkillItem => item !== null)
    if (items.length > 0) {
      return { groups: [], items }
    }
  }

  return null
}

export function getSkillsData(character: Character): SkillsModuleData {
  return readStoredSkillsData(character) ?? { groups: [], items: [] }
}

/**
 * Berechnet den Gesamtwürfelpool (`Stufe + effektiver Attributwert`) einer Fertigkeit.
 */
export function calculateSkillDicePool(
  skill: SkillItem,
  attributes: AttributeItem[],
): { pool: number; attrBase: number; attrEffective: number } {
  const attr = attributes.find((item) => item.key === skill.linkedAttribute)
  const attrBase = attr?.base ?? 0
  const attrEffective = attr ? getEffectiveAttribute(attr) : 0
  return {
    pool: roundAttr(skill.rating + attrEffective),
    attrBase,
    attrEffective,
  }
}
