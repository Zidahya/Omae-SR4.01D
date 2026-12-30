/**
 * Zentrale Schema-Version für künftige Migrationen von gespeicherten oder
 * importierten Charakter-JSON-Dateien.
 */
export const CURRENT_SCHEMA_VERSION = 1

/**
 * Optionaler Quellenverweis für nutzereigene Einträge.
 * Es werden keinerlei geschützte Regeltexte ausgeliefert.
 */
export interface SourceReference {
  book?: string
  page?: string
}

export type CharacterMode = 'CREATION' | 'CAREER'

export type CurrencyType = 'KARMA' | 'NUYEN' | 'BP'

export interface CharacterMeta {
  id: string
  name: string
  metatype: string
  archetype: string
  notes: string
  updatedAt: string
  sourceRef?: SourceReference
}

export interface CharacterVitals {
  edgeCurrent: number
  edgeMax: number
  karma: number
  nuyen: number
  physicalDamage: number
  physicalMax: number
  stunDamage: number
  stunMax: number
}

export interface LogEntry {
  id: string
  timestamp: string
  currency: CurrencyType
  amount: number
  reason: string
  tag?: string
  sourceRef?: SourceReference
}

export interface ValidationOverride {
  id: string
  ruleId: string      // z. B. "MAX_ATTR_BP_CREATION"
  targetId?: string   // optional, z. B. spezifische Skill- oder Item-ID
  reason: string      // Begründung des Nutzers / SL-Entscheid
  createdAt: string
}

export interface CareerSnapshot {
  transitionedAt: string
  karmaAtStart: number
  nuyenAtStart: number
  edgeMaxAtStart: number
}

export interface QuickDicePool {
  id: string
  name: string   // z. B. "Wahrnehmung", "Ausweichen"
  pool: number   // z. B. 12
}

/**
 * Vollständiges, JSON-serialisierbares Core-Datenmodell eines SR4-Charakters.
 * Zukünftige Detail-Module speichern ihre Fachdaten isoliert unter `modulesData[moduleId]`.
 */
export interface Character {
  schemaVersion: number
  mode: CharacterMode
  meta: CharacterMeta
  vitals: CharacterVitals
  logbook: LogEntry[]
  validationOverrides: ValidationOverride[]
  quickPools?: QuickDicePool[]
  modulesData: Record<string, unknown>
  careerSnapshot?: CareerSnapshot
}
