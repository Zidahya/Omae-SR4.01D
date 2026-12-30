import type { Character } from '../../types/character'

export type AttributeKey =
  | 'KON'
  | 'GES'
  | 'REA'
  | 'STR'
  | 'CHA'
  | 'INT'
  | 'LOG'
  | 'WIL'
  | 'EDG'
  | 'ESS'
  | 'MAG'
  | 'RES'

export interface AttributeEntry {
  key: AttributeKey
  label: string
  base: number
  augmented?: number // optional für Cyberware/Magie
}

export interface SkillEntry {
  id: string
  name: string
  rating: number
  linkedAttribute?: AttributeEntry['key']
  specialization?: string
  book?: string
  page?: string
}

export interface AttributesSkillsData {
  attributes: AttributeEntry[]
  skills: SkillEntry[]
}

export interface AttributeMeta {
  key: AttributeKey
  label: string
  defaultBase: number
}

export const ATTRIBUTE_META: readonly AttributeMeta[] = [
  { key: 'KON', label: 'Konstitution', defaultBase: 3 },
  { key: 'GES', label: 'Geschicklichkeit', defaultBase: 3 },
  { key: 'REA', label: 'Reaktion', defaultBase: 3 },
  { key: 'STR', label: 'Stärke', defaultBase: 3 },
  { key: 'CHA', label: 'Charisma', defaultBase: 3 },
  { key: 'INT', label: 'Intuition', defaultBase: 3 },
  { key: 'LOG', label: 'Logik', defaultBase: 3 },
  { key: 'WIL', label: 'Willenskraft', defaultBase: 3 },
  { key: 'EDG', label: 'Edge', defaultBase: 2 },
  { key: 'ESS', label: 'Essenz', defaultBase: 6 },
  { key: 'MAG', label: 'Magie', defaultBase: 0 },
  { key: 'RES', label: 'Resonanz', defaultBase: 0 },
] as const

const ATTRIBUTE_KEYS = new Set<string>(ATTRIBUTE_META.map((item) => item.key))

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function roundClean(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return rounded === 0 ? 0 : rounded
}

export function createDefaultAttributes(edgeMax = 2): AttributeEntry[] {
  return ATTRIBUTE_META.map((meta) => ({
    key: meta.key,
    label: meta.label,
    base: meta.key === 'EDG' ? edgeMax : meta.defaultBase,
  }))
}

function normalizeAttributeEntry(raw: unknown): AttributeEntry | null {
  if (!isRecord(raw) || typeof raw.key !== 'string' || !ATTRIBUTE_KEYS.has(raw.key)) {
    return null
  }
  const key = raw.key as AttributeKey
  const meta = ATTRIBUTE_META.find((item) => item.key === key)
  if (!meta) return null
  const base =
    typeof raw.base === 'number' && Number.isFinite(raw.base) ? raw.base : meta.defaultBase
  const augmented =
    typeof raw.augmented === 'number' && Number.isFinite(raw.augmented)
      ? raw.augmented
      : undefined
  return {
    key,
    label: typeof raw.label === 'string' && raw.label ? raw.label : meta.label,
    base,
    ...(augmented !== undefined ? { augmented } : {}),
  }
}

function normalizeSkillEntry(raw: unknown): SkillEntry | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating) ? raw.rating : 0
  const linkedAttribute =
    typeof raw.linkedAttribute === 'string' && ATTRIBUTE_KEYS.has(raw.linkedAttribute)
      ? (raw.linkedAttribute as AttributeKey)
      : undefined
  return {
    id: raw.id,
    name: raw.name,
    rating,
    ...(linkedAttribute ? { linkedAttribute } : {}),
    ...(typeof raw.specialization === 'string' && raw.specialization
      ? { specialization: raw.specialization }
      : {}),
    ...(typeof raw.book === 'string' && raw.book ? { book: raw.book } : {}),
    ...(typeof raw.page === 'string' && raw.page ? { page: raw.page } : {}),
  }
}

/**
 * Liest `modulesData.attributesSkills`, sofern vorhanden.
 * Liefert `null`, wenn noch keine Daten gepflegt wurden (z. B. für optionale Prüfregeln).
 */
export function readStoredAttributesSkillsData(
  character: Character,
): AttributesSkillsData | null {
  const raw = character.modulesData?.attributesSkills
  if (!isRecord(raw)) return null

  const attributes = Array.isArray(raw.attributes)
    ? raw.attributes
        .map(normalizeAttributeEntry)
        .filter((item): item is AttributeEntry => item !== null)
    : []

  const skills = Array.isArray(raw.skills)
    ? raw.skills
        .map(normalizeSkillEntry)
        .filter((item): item is SkillEntry => item !== null)
    : []

  return { attributes, skills }
}

/**
 * Liefert vollständige Moduldaten inkl. aller 12 Standardattribute
 * (ergänzt fehlende Attribute mit Default-Werten).
 */
export function getAttributesSkillsData(character: Character): AttributesSkillsData {
  const stored = readStoredAttributesSkillsData(character)
  const storedByKey = new Map<AttributeKey, AttributeEntry>()
  if (stored) {
    for (const entry of stored.attributes) {
      storedByKey.set(entry.key, entry)
    }
  }

  const attributes = createDefaultAttributes(character.vitals.edgeMax).map(
    (fallback) => storedByKey.get(fallback.key) ?? fallback,
  )

  return {
    attributes,
    skills: stored?.skills ?? [],
  }
}

export function getEffectiveAttributeValue(attr: AttributeEntry): number {
  return attr.augmented !== undefined ? attr.augmented : attr.base
}

/**
 * Berechnet den Gesamtwürfelpool einer Fertigkeit (Stufe + effektiver Attributwert).
 */
export function calculateSkillPool(
  skill: SkillEntry,
  attributes: AttributeEntry[],
): { total: number; attributeValue: number | null } {
  if (!skill.linkedAttribute) {
    return { total: roundClean(skill.rating), attributeValue: null }
  }
  const attr = attributes.find((item) => item.key === skill.linkedAttribute)
  if (!attr) {
    return { total: roundClean(skill.rating), attributeValue: null }
  }
  const attributeValue = getEffectiveAttributeValue(attr)
  return {
    total: roundClean(skill.rating + attributeValue),
    attributeValue,
  }
}
