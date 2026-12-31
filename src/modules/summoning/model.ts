import type { Character } from '../../types/character'
import { getAttributesData, getEffectiveAttribute, roundAttr } from '../attributes/model'
import { getSkillsData } from '../skills/model'
import { readStoredSpellsData } from '../spells/model'

export interface SpiritItem {
  id: string
  nameOrType: string     // z. B. "Geist des Feuers"
  force: number          // Kraftstufe
  servicesRemaining: number
  servicesMax: number
  isBound: boolean       // false = beschworen/aktiv, true = gebunden
  astralStatus: string   // z. B. "Astral präsent", "Auf Abruf"
  powers?: string
  notes?: string
}

export interface SummoningModuleData {
  spirits: SpiritItem[]
  summoningPool?: number
  bindingPool?: number
  drainPool?: number
}

export interface SummoningMetrics {
  summoningPool: number
  bindingPool: number
  drainPool: number
  totalCount: number
  activeCount: number
  boundCount: number
  summoningDerived: number
  bindingDerived: number
  drainDerived: number
}

export const ASTRAL_STATUS_OPTIONS: readonly string[] = [
  'Astral präsent',
  'Materialisiert',
  'Auf Abruf',
  'Standby',
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Begrenzt Dienste sauber auf ganzzahlige Werte mit `servicesMax >= 0` und
 * `0 <= servicesRemaining <= servicesMax`.
 */
export function clampSpiritServices(
  servicesRemaining: number,
  servicesMax: number,
): { servicesRemaining: number; servicesMax: number } {
  const safeMax = Number.isFinite(servicesMax) ? Math.max(0, Math.floor(servicesMax)) : 0
  const safeRemaining = Number.isFinite(servicesRemaining)
    ? Math.max(0, Math.min(safeMax, Math.floor(servicesRemaining)))
    : 0
  return { servicesRemaining: safeRemaining, servicesMax: safeMax }
}

function normalizeSpiritItem(raw: unknown): SpiritItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.nameOrType !== 'string') {
    return null
  }
  const force =
    typeof raw.force === 'number' && Number.isFinite(raw.force)
      ? Math.max(1, Math.floor(raw.force))
      : 1
  const isBound = raw.isBound === true
  const rawMax =
    typeof raw.servicesMax === 'number' && Number.isFinite(raw.servicesMax)
      ? raw.servicesMax
      : 0
  const rawRemaining =
    typeof raw.servicesRemaining === 'number' && Number.isFinite(raw.servicesRemaining)
      ? raw.servicesRemaining
      : rawMax
  const { servicesRemaining, servicesMax } = clampSpiritServices(rawRemaining, rawMax)

  const astralStatus =
    typeof raw.astralStatus === 'string' && raw.astralStatus.trim()
      ? raw.astralStatus.trim()
      : isBound
        ? 'Auf Abruf'
        : 'Astral präsent'

  return {
    id: raw.id,
    nameOrType: raw.nameOrType,
    force,
    servicesRemaining,
    servicesMax,
    isBound,
    astralStatus,
    ...(typeof raw.powers === 'string' && raw.powers.trim() ? { powers: raw.powers.trim() } : {}),
    ...(typeof raw.notes === 'string' && raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
  }
}

function normalizeOptionalPool(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined
  return Math.max(0, roundAttr(raw))
}

/**
 * Liest gespeicherte Beschwörungs-Daten aus `character.modulesData.summoning`.
 * Akzeptiert sowohl `{ spirits, summoningPool?, bindingPool?, drainPool? }`
 * als auch ein reines `SpiritItem[]`-Array.
 */
export function readStoredSummoningData(
  character: Character,
): SummoningModuleData | null {
  const raw = character.modulesData?.summoning
  if (raw === undefined || raw === null) return null

  if (Array.isArray(raw)) {
    const spirits = raw
      .map(normalizeSpiritItem)
      .filter((item): item is SpiritItem => item !== null)
    return { spirits }
  }

  if (isRecord(raw)) {
    const hasKnownKey =
      'spirits' in raw ||
      'summoningPool' in raw ||
      'bindingPool' in raw ||
      'drainPool' in raw
    if (!hasKnownKey) return null

    const spirits = Array.isArray(raw.spirits)
      ? raw.spirits
          .map(normalizeSpiritItem)
          .filter((item): item is SpiritItem => item !== null)
      : []

    const summoningPool = normalizeOptionalPool(raw.summoningPool)
    const bindingPool = normalizeOptionalPool(raw.bindingPool)
    const drainPool = normalizeOptionalPool(raw.drainPool)

    return {
      spirits,
      ...(summoningPool !== undefined ? { summoningPool } : {}),
      ...(bindingPool !== undefined ? { bindingPool } : {}),
      ...(drainPool !== undefined ? { drainPool } : {}),
    }
  }

  return null
}

export function getSummoningData(character: Character): SummoningModuleData {
  return readStoredSummoningData(character) ?? { spirits: [] }
}

function findSkillRating(character: Character, matchers: string[]): number {
  const skills = getSkillsData(character).items
  const found = skills.find((skill) => {
    const normalized = skill.name.toLowerCase()
    return matchers.some((term) => normalized.includes(term))
  })
  return found ? found.rating : 0
}

/**
 * Berechnet Kennzahlen für die Beschwörungs-Leiste aus Attributen (`MAG`, `WIL`, `CHA`),
 * optionalen Fertigkeiten (`Beschwören`/`Herbeirufen`, `Binden`) und ggf. `spells.meta.drainPool`.
 * Explizite Overrides in `SummoningModuleData` haben Vorrang.
 */
export function calculateSummoningMetrics(
  character: Character,
  data: SummoningModuleData = getSummoningData(character),
): SummoningMetrics {
  const attrs = getAttributesData(character).items
  const getEff = (key: string) => {
    const item = attrs.find((entry) => entry.key === key)
    return item ? getEffectiveAttribute(item) : 0
  }

  const magEff = getEff('MAG')
  const wilEff = getEff('WIL')
  const chaEff = getEff('CHA')

  const summonSkill = findSkillRating(character, ['beschwören', 'herbeirufen'])
  const bindSkill = findSkillRating(character, ['binden'])

  const summoningDerived = Math.max(0, roundAttr(magEff + summonSkill))
  const bindingDerived = Math.max(0, roundAttr(magEff + bindSkill))

  const storedSpells = readStoredSpellsData(character)
  const drainDerived =
    storedSpells !== null
      ? storedSpells.meta.drainPool
      : Math.max(0, roundAttr(wilEff + chaEff))

  const activeCount = data.spirits.filter((s) => !s.isBound).length
  const boundCount = data.spirits.filter((s) => s.isBound).length

  return {
    summoningPool: data.summoningPool ?? summoningDerived,
    bindingPool: data.bindingPool ?? bindingDerived,
    drainPool: data.drainPool ?? drainDerived,
    totalCount: data.spirits.length,
    activeCount,
    boundCount,
    summoningDerived,
    bindingDerived,
    drainDerived,
  }
}
