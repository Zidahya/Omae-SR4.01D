import {
  CURRENT_SCHEMA_VERSION,
  type Character,
  type CharacterMode,
  type CurrencyType,
  type LogEntry,
  type QuickDicePool,
  type SourceReference,
  type ValidationOverride,
} from '../types/character'

const VALID_MODES: readonly CharacterMode[] = ['CREATION', 'CAREER']
const VALID_CURRENCIES: readonly CurrencyType[] = ['KARMA', 'NUYEN', 'BP']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Ungültiger Zahlenwert im Feld „${field}“.`)
  }
  return value
}

function asString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Ungültiger Textwert im Feld „${field}“.`)
  }
  return value
}

function parseSourceRef(raw: unknown): SourceReference | undefined {
  if (!isRecord(raw)) return undefined
  const book = typeof raw.book === 'string' ? raw.book : undefined
  const page = typeof raw.page === 'string' ? raw.page : undefined
  if (!book && !page) return undefined
  return { book, page }
}

function parseLogEntry(raw: unknown, index: number): LogEntry {
  if (!isRecord(raw)) {
    throw new Error(`Logbuch-Eintrag #${index + 1} ist kein gültiges Objekt.`)
  }
  const currency = raw.currency as CurrencyType
  if (!VALID_CURRENCIES.includes(currency)) {
    throw new Error(`Logbuch-Eintrag #${index + 1} enthält eine unbekannte Währung.`)
  }
  return {
    id: asString(raw.id, `logbook[${index}].id`),
    timestamp: asString(raw.timestamp, `logbook[${index}].timestamp`),
    currency,
    amount: asFiniteNumber(raw.amount, `logbook[${index}].amount`),
    reason: asString(raw.reason, `logbook[${index}].reason`),
    tag: typeof raw.tag === 'string' ? raw.tag : undefined,
    sourceRef: parseSourceRef(raw.sourceRef),
  }
}

function parseValidationOverride(raw: unknown, index: number): ValidationOverride {
  if (!isRecord(raw)) {
    throw new Error(`Override #${index + 1} ist kein gültiges Objekt.`)
  }
  return {
    id: asString(raw.id, `validationOverrides[${index}].id`),
    ruleId: asString(raw.ruleId, `validationOverrides[${index}].ruleId`),
    targetId: typeof raw.targetId === 'string' ? raw.targetId : undefined,
    reason: asString(raw.reason, `validationOverrides[${index}].reason`),
    createdAt: asString(raw.createdAt, `validationOverrides[${index}].createdAt`),
  }
}

function parseQuickDicePool(raw: unknown, index: number): QuickDicePool {
  if (!isRecord(raw)) {
    throw new Error(`Würfelpool #${index + 1} ist kein gültiges Objekt.`)
  }
  return {
    id: asString(raw.id, `quickPools[${index}].id`),
    name: asString(raw.name, `quickPools[${index}].name`),
    pool: asFiniteNumber(raw.pool, `quickPools[${index}].pool`),
  }
}

export function serializeCharacterToJson(character: Character): string {
  return JSON.stringify(character, null, 2)
}

export function buildCharacterFilename(character: Character): string {
  const safeName = character.meta.name
    .toLowerCase()
    .replace(/[^a-z0-9äöüß]+/gi, '-')
    .replace(/^-+|-+$/g, '')
  const stamp = new Date().toISOString().slice(0, 10)
  return `omae-sr4-${safeName || 'runner'}-${stamp}.json`
}

export function downloadCharacterJson(character: Character): void {
  const json = serializeCharacterToJson(character)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = buildCharacterFilename(character)
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

/**
 * Parst und validiert eine importierte Charakter-JSON-Datei defensiv.
 * Wirft bei ungültigem Format eine verständliche deutsche Fehlermeldung.
 */
export function parseCharacterFromJson(rawJson: string): Character {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    throw new Error('Die Datei enthält kein gültiges JSON-Format.')
  }

  if (!isRecord(parsed)) {
    throw new Error('Die JSON-Datei muss ein Charakter-Objekt enthalten.')
  }

  const schemaVersion = asFiniteNumber(parsed.schemaVersion, 'schemaVersion')
  if (schemaVersion < 1) {
    throw new Error('Nicht unterstützte schemaVersion (erwartet >= 1).')
  }

  const mode = parsed.mode as CharacterMode
  if (!VALID_MODES.includes(mode)) {
    throw new Error('Ungültiger Modus (erwartet CREATION oder CAREER).')
  }

  if (!isRecord(parsed.meta)) {
    throw new Error('Das Feld „meta“ fehlt oder ist ungültig.')
  }
  const meta = {
    id: asString(parsed.meta.id, 'meta.id'),
    name: asString(parsed.meta.name, 'meta.name'),
    metatype: asString(parsed.meta.metatype, 'meta.metatype'),
    archetype: asString(parsed.meta.archetype, 'meta.archetype'),
    notes: typeof parsed.meta.notes === 'string' ? parsed.meta.notes : '',
    updatedAt:
      typeof parsed.meta.updatedAt === 'string'
        ? parsed.meta.updatedAt
        : new Date().toISOString(),
    sourceRef: parseSourceRef(parsed.meta.sourceRef),
  }

  if (!isRecord(parsed.vitals)) {
    throw new Error('Das Feld „vitals“ fehlt oder ist ungültig.')
  }
  const vitals = {
    edgeCurrent: asFiniteNumber(parsed.vitals.edgeCurrent, 'vitals.edgeCurrent'),
    edgeMax: asFiniteNumber(parsed.vitals.edgeMax, 'vitals.edgeMax'),
    karma: asFiniteNumber(parsed.vitals.karma, 'vitals.karma'),
    nuyen: asFiniteNumber(parsed.vitals.nuyen, 'vitals.nuyen'),
    physicalDamage: asFiniteNumber(parsed.vitals.physicalDamage, 'vitals.physicalDamage'),
    physicalMax: asFiniteNumber(parsed.vitals.physicalMax, 'vitals.physicalMax'),
    stunDamage: asFiniteNumber(parsed.vitals.stunDamage, 'vitals.stunDamage'),
    stunMax: asFiniteNumber(parsed.vitals.stunMax, 'vitals.stunMax'),
  }

  if (!Array.isArray(parsed.logbook)) {
    throw new Error('Das Feld „logbook“ muss ein Array sein.')
  }
  const logbook = parsed.logbook.map((item, idx) => parseLogEntry(item, idx))

  if (!Array.isArray(parsed.validationOverrides)) {
    throw new Error('Das Feld „validationOverrides“ muss ein Array sein.')
  }
  const validationOverrides = parsed.validationOverrides.map((item, idx) =>
    parseValidationOverride(item, idx),
  )

  let quickPools: QuickDicePool[] = []
  if (parsed.quickPools !== undefined && parsed.quickPools !== null) {
    if (!Array.isArray(parsed.quickPools)) {
      throw new Error('Das Feld „quickPools“ muss ein Array sein.')
    }
    quickPools = parsed.quickPools.map((item, idx) => parseQuickDicePool(item, idx))
  }

  const modulesData = isRecord(parsed.modulesData) ? parsed.modulesData : {}

  let careerSnapshot: Character['careerSnapshot']
  if (isRecord(parsed.careerSnapshot)) {
    careerSnapshot = {
      transitionedAt: asString(parsed.careerSnapshot.transitionedAt, 'careerSnapshot.transitionedAt'),
      karmaAtStart: asFiniteNumber(parsed.careerSnapshot.karmaAtStart, 'careerSnapshot.karmaAtStart'),
      nuyenAtStart: asFiniteNumber(parsed.careerSnapshot.nuyenAtStart, 'careerSnapshot.nuyenAtStart'),
      edgeMaxAtStart: asFiniteNumber(parsed.careerSnapshot.edgeMaxAtStart, 'careerSnapshot.edgeMaxAtStart'),
    }
  }

  return {
    schemaVersion: schemaVersion || CURRENT_SCHEMA_VERSION,
    mode,
    meta,
    vitals,
    logbook,
    validationOverrides,
    quickPools,
    modulesData,
    careerSnapshot,
  }
}
