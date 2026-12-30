import type { Character } from '../../types/character'

export type CoreAttributeKey =
  | 'KON'
  | 'GES'
  | 'REA'
  | 'STR'
  | 'CHA'
  | 'INT'
  | 'LOG'
  | 'WIL'

export type AttributeKey = CoreAttributeKey | 'EDG' | 'ESS' | 'MAG' | 'RES'

export interface AttributeItem {
  key: AttributeKey
  label: string
  base: number
  augmented?: number // optionaler modifizierter Wert durch Cyberware/Magie
}

export interface AttributesModuleData {
  items: AttributeItem[]
  initiativePasses: number // Standard: 1
  initiativeBonus?: number // optionaler zusätzlicher INI-Modifikator
}

export interface AttributeDefaultMeta {
  key: AttributeKey
  label: string
  defaultBase: number
}

export const CORE_ATTRIBUTE_KEYS: readonly CoreAttributeKey[] = [
  'KON',
  'GES',
  'REA',
  'STR',
  'CHA',
  'INT',
  'LOG',
  'WIL',
] as const

export const ATTRIBUTE_DEFAULTS: readonly AttributeDefaultMeta[] = [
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

const ALL_KEYS = new Set<string>(ATTRIBUTE_DEFAULTS.map((meta) => meta.key))
const CORE_KEY_SET = new Set<string>(CORE_ATTRIBUTE_KEYS)

const essenceFormatter = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isCoreAttributeKey(key: string): key is CoreAttributeKey {
  return CORE_KEY_SET.has(key)
}

export function roundAttr(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return rounded === 0 ? 0 : rounded
}

export function formatEssence(value: number): string {
  return essenceFormatter.format(roundAttr(value))
}

export function getEffectiveAttribute(item: AttributeItem): number {
  return item.augmented !== undefined ? item.augmented : item.base
}

export function getAttributeDelta(item: AttributeItem): number {
  if (item.augmented === undefined) return 0
  return roundAttr(item.augmented - item.base)
}

export function createDefaultAttributeItems(edgeMax = 2): AttributeItem[] {
  return ATTRIBUTE_DEFAULTS.map((meta) => ({
    key: meta.key,
    label: meta.label,
    base: meta.key === 'EDG' ? edgeMax : meta.defaultBase,
  }))
}

function normalizeAttributeItem(raw: unknown): AttributeItem | null {
  if (!isRecord(raw) || typeof raw.key !== 'string' || !ALL_KEYS.has(raw.key)) {
    return null
  }
  const key = raw.key as AttributeKey
  const meta = ATTRIBUTE_DEFAULTS.find((entry) => entry.key === key)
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

/**
 * Liest gespeicherte Attributdaten aus `modulesData.attributes`
 * (unterstützt `{ items, initiativePasses?, initiativeBonus? }` sowie reines Array).
 * Fällt für ältere Charaktere auf `modulesData.attributesSkills.attributes` zurück.
 */
export function readStoredAttributesData(
  character: Character,
): AttributesModuleData | null {
  const raw = character.modulesData?.attributes
  if (Array.isArray(raw)) {
    const items = raw
      .map(normalizeAttributeItem)
      .filter((item): item is AttributeItem => item !== null)
    return { items, initiativePasses: 1 }
  }

  if (isRecord(raw) && Array.isArray(raw.items)) {
    const items = raw.items
      .map(normalizeAttributeItem)
      .filter((item): item is AttributeItem => item !== null)
    const initiativePasses =
      typeof raw.initiativePasses === 'number' && Number.isFinite(raw.initiativePasses)
        ? Math.max(1, Math.min(5, Math.floor(raw.initiativePasses)))
        : 1
    const initiativeBonus =
      typeof raw.initiativeBonus === 'number' && Number.isFinite(raw.initiativeBonus)
        ? roundAttr(raw.initiativeBonus)
        : undefined
    return {
      items,
      initiativePasses,
      ...(initiativeBonus !== undefined && initiativeBonus !== 0 ? { initiativeBonus } : {}),
    }
  }

  const legacy = character.modulesData?.attributesSkills
  if (isRecord(legacy) && Array.isArray(legacy.attributes)) {
    const items = legacy.attributes
      .map(normalizeAttributeItem)
      .filter((item): item is AttributeItem => item !== null)
    if (items.length > 0) {
      return { items, initiativePasses: 1 }
    }
  }

  return null
}

/**
 * Liefert vollständige Attributdaten (alle 12 Attribute) und synchronisiert
 * `EDG.base` automatisch mit `character.vitals.edgeMax`.
 */
export function getAttributesData(character: Character): AttributesModuleData {
  const stored = readStoredAttributesData(character)
  const byKey = new Map<AttributeKey, AttributeItem>()
  if (stored) {
    for (const item of stored.items) {
      byKey.set(item.key, item)
    }
  }

  const items = createDefaultAttributeItems(character.vitals.edgeMax).map((fallback) => {
    const existing = byKey.get(fallback.key)
    if (fallback.key === 'EDG') {
      return {
        ...fallback,
        base: character.vitals.edgeMax,
        ...(existing?.augmented !== undefined ? { augmented: existing.augmented } : {}),
      }
    }
    return existing ?? fallback
  })

  return {
    items,
    initiativePasses: stored?.initiativePasses ?? 1,
    ...(stored?.initiativeBonus !== undefined ? { initiativeBonus: stored.initiativeBonus } : {}),
  }
}

export function calculateInitiative(
  items: AttributeItem[],
  initiativePasses = 1,
  initiativeBonus = 0,
): { baseIni: number; effectiveIni: number; delta: number; passes: number } {
  const rea = items.find((item) => item.key === 'REA')
  const int = items.find((item) => item.key === 'INT')
  const reaBase = rea?.base ?? 0
  const intBase = int?.base ?? 0
  const reaEff = rea ? getEffectiveAttribute(rea) : 0
  const intEff = int ? getEffectiveAttribute(int) : 0
  const safeBonus = Number.isFinite(initiativeBonus) ? roundAttr(initiativeBonus) : 0

  const baseIni = roundAttr(reaBase + intBase)
  const effectiveIni = roundAttr(reaEff + intEff + safeBonus)
  return {
    baseIni,
    effectiveIni,
    delta: roundAttr(effectiveIni - baseIni),
    passes: Math.max(1, Math.min(5, Math.floor(initiativePasses || 1))),
  }
}
