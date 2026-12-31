import type { Character } from '../../types/character'
import {
  getAttributesData,
  getEffectiveAttribute,
  roundAttr,
  type AttributeItem,
  type AttributeKey,
} from '../attributes/model'

export type SpellCategory =
  | 'KAMPF'
  | 'WAHRNEHMUNG'
  | 'ILLUSION'
  | 'HEILUNG'
  | 'MANIPULATION'

export interface SpellItem {
  id: string
  name: string
  category: SpellCategory
  drainCode: string // z. B. "(K/2)+1"
  range: string     // z. B. "BL", "B"
  type: string      // z. B. "M" oder "P"
  duration: string  // z. B. "S", "A", "P"
  notes?: string
  book?: string
  page?: string
}

export interface MagicMeta {
  tradition: string        // z. B. "Hermetisch", "Schamanisch"
  drainAttributes: string  // z. B. "WIL + LOG" oder "WIL + CHA"
  drainPool: number
}

export interface SpellsModuleData {
  meta: MagicMeta
  items: SpellItem[]
}

export const SPELL_CATEGORIES: readonly SpellCategory[] = [
  'KAMPF',
  'WAHRNEHMUNG',
  'ILLUSION',
  'HEILUNG',
  'MANIPULATION',
] as const

export const SPELL_CATEGORY_LABELS: Record<SpellCategory, string> = {
  KAMPF: 'Kampf',
  WAHRNEHMUNG: 'Wahrnehmung',
  ILLUSION: 'Illusion',
  HEILUNG: 'Heilung',
  MANIPULATION: 'Manipulation',
}

export interface TraditionPreset {
  label: string
  tradition: string
  drainAttributes: string
}

export const TRADITION_PRESETS: readonly TraditionPreset[] = [
  { label: 'Hermetisch', tradition: 'Hermetisch', drainAttributes: 'WIL + LOG' },
  { label: 'Schamanisch', tradition: 'Schamanisch', drainAttributes: 'WIL + CHA' },
  { label: 'Intuitiv', tradition: 'Intuitiv', drainAttributes: 'WIL + INT' },
] as const

const VALID_CATEGORIES = new Set<string>(SPELL_CATEGORIES)

const VALID_ATTR_KEYS = new Set<string>([
  'KON',
  'GES',
  'REA',
  'STR',
  'CHA',
  'INT',
  'LOG',
  'WIL',
  'EDG',
  'MAG',
  'RES',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Berechnet den Entzugswiderstands-Würfelpool anhand einer Formel wie
 * "WIL + LOG", "WIL + CHA" oder "WIL + LOG + 2" unter Nutzung effektiver
 * Attributwerte (inkl. `augmented`). Gibt `null` zurück, wenn kein bekanntes
 * Attribut erkannt wurde.
 */
export function calculateDrainFromAttributes(
  drainAttributes: string,
  attributes: AttributeItem[],
): number | null {
  const normalized = drainAttributes.trim()
  if (!normalized) return null

  const byKey = new Map<AttributeKey, AttributeItem>()
  for (const item of attributes) {
    byKey.set(item.key, item)
  }

  // Vorzeichenbehaftete Tokens extrahieren: z. B. ["+WIL", "+LOG", "-1"]
  const sanitized = normalized.replaceAll('−', '-')
  const tokenRegex = /([+-]?)\s*([A-Za-zÄÖÜäöüß]+|\d+(?:[.,]\d+)?)/g
  let total = 0
  let matchedAttributeCount = 0

  for (const match of sanitized.matchAll(tokenRegex)) {
    const sign = match[1] === '-' ? -1 : 1
    const rawToken = match[2]
    const upper = rawToken.toUpperCase()

    if (VALID_ATTR_KEYS.has(upper)) {
      const attr = byKey.get(upper as AttributeKey)
      const value = attr ? getEffectiveAttribute(attr) : 0
      total += sign * value
      matchedAttributeCount += 1
      continue
    }

    const numeric = Number(rawToken.replace(',', '.'))
    if (Number.isFinite(numeric)) {
      total += sign * numeric
    }
  }

  if (matchedAttributeCount === 0) return null
  return Math.max(0, roundAttr(total))
}

export function createDefaultMagicMeta(attributes?: AttributeItem[]): MagicMeta {
  const defaultAttrs = 'WIL + LOG'
  const calculated = attributes
    ? calculateDrainFromAttributes(defaultAttrs, attributes)
    : null
  return {
    tradition: 'Hermetisch',
    drainAttributes: defaultAttrs,
    drainPool: calculated ?? 6,
  }
}

function normalizeSpellItem(raw: unknown): SpellItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const category: SpellCategory =
    typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category)
      ? (raw.category as SpellCategory)
      : 'KAMPF'

  return {
    id: raw.id,
    name: raw.name,
    category,
    drainCode: typeof raw.drainCode === 'string' && raw.drainCode.trim() ? raw.drainCode.trim() : '(K/2)',
    range: typeof raw.range === 'string' && raw.range.trim() ? raw.range.trim() : 'BL',
    type: typeof raw.type === 'string' && raw.type.trim() ? raw.type.trim() : 'M',
    duration: typeof raw.duration === 'string' && raw.duration.trim() ? raw.duration.trim() : 'S',
    ...(typeof raw.notes === 'string' && raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
    ...(typeof raw.book === 'string' && raw.book.trim() ? { book: raw.book.trim() } : {}),
    ...(typeof raw.page === 'string' && raw.page.trim() ? { page: raw.page.trim() } : {}),
  }
}

function normalizeMagicMeta(raw: unknown, fallback: MagicMeta): MagicMeta {
  if (!isRecord(raw)) return fallback

  const tradition =
    typeof raw.tradition === 'string' && raw.tradition.trim()
      ? raw.tradition.trim()
      : fallback.tradition
  const drainAttributes =
    typeof raw.drainAttributes === 'string' && raw.drainAttributes.trim()
      ? raw.drainAttributes.trim()
      : fallback.drainAttributes
  const drainPool =
    typeof raw.drainPool === 'number' && Number.isFinite(raw.drainPool)
      ? Math.max(0, roundAttr(raw.drainPool))
      : fallback.drainPool

  return {
    tradition,
    drainAttributes,
    drainPool,
  }
}

/**
 * Liest gespeicherte Zauber-Daten aus `character.modulesData.spells`.
 * Akzeptiert sowohl `{ meta?, items? }` als auch ein reines `SpellItem[]`-Array.
 */
export function readStoredSpellsData(
  character: Character,
): SpellsModuleData | null {
  const raw = character.modulesData?.spells
  if (raw === undefined || raw === null) return null

  if (Array.isArray(raw)) {
    const items = raw
      .map(normalizeSpellItem)
      .filter((item): item is SpellItem => item !== null)
    const fallbackMeta = createDefaultMagicMeta(getAttributesData(character).items)
    return { meta: fallbackMeta, items }
  }

  if (isRecord(raw)) {
    const hasKnownKey = 'meta' in raw || 'items' in raw
    if (!hasKnownKey) return null

    const attributes = getAttributesData(character).items
    const baseFallback = createDefaultMagicMeta(attributes)
    const rawMeta = isRecord(raw.meta) ? raw.meta : undefined
    const drainAttrsForFallback =
      rawMeta && typeof rawMeta.drainAttributes === 'string' && rawMeta.drainAttributes.trim()
        ? rawMeta.drainAttributes.trim()
        : baseFallback.drainAttributes
    const computedPool = calculateDrainFromAttributes(drainAttrsForFallback, attributes)
    const metaFallback: MagicMeta = {
      ...baseFallback,
      drainAttributes: drainAttrsForFallback,
      drainPool: computedPool ?? baseFallback.drainPool,
    }

    const items = Array.isArray(raw.items)
      ? raw.items
          .map(normalizeSpellItem)
          .filter((item): item is SpellItem => item !== null)
      : []

    return {
      meta: normalizeMagicMeta(raw.meta, metaFallback),
      items,
    }
  }

  return null
}

/**
 * Liefert vollständige Zauber-Daten inkl. aus Attributen abgeleitetem Standard-Entzugspool.
 */
export function getSpellsData(character: Character): SpellsModuleData {
  const stored = readStoredSpellsData(character)
  if (stored) return stored
  const attributes = getAttributesData(character).items
  return {
    meta: createDefaultMagicMeta(attributes),
    items: [],
  }
}
