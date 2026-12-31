import type { ComponentType } from 'react'
import type { Character } from '../types/character'
import type { ModuleCategory, ValidationIssue } from '../types/validation'
import { attributesModule } from './attributes'
import { cyberBiowareModule } from './cyberBioware'
import { matrixModule } from './matrix'
import { skillsModule } from './skills'
import { spellsModule } from './spells'
import { summoningModule } from './summoning'

export interface SheetModuleProps {
  character: Character
  onUpdateCharacter: (updated: Character) => void
  validationIssues: ValidationIssue[]
}

/**
 * Verbindliche Plugin-Schnittstelle für alle Slot-Module (Abschnitt 4).
 * Zukünftige Module (z. B. Fertigkeiten, Kampf, Magie, Geister, Drohnen,
 * Haushaltsbuch, Connections) registrieren sich über `registerModule`.
 */
export interface SheetModuleDefinition {
  id: string
  title: string
  icon: string // Icon-Name
  category: ModuleCategory
  // Optional: Gibt an, ob das Modul für diesen Charakter aktiv/sichtbar ist
  isVisible?: (character: Character) => boolean
  component: ComponentType<SheetModuleProps>
}

export type ThemePresetId = 'mensch' | 'maschine' | 'magie'

export interface ThemePreset {
  id: ThemePresetId
  label: string
  slotA: string
  slotB: string
}

/**
 * Kopfzeilen-Presets für schnellen Slot-Wechsel (Mensch / Maschine / Magie).
 */
export const THEME_PRESETS: readonly ThemePreset[] = [
  { id: 'mensch', label: 'Mensch', slotA: 'attributes', slotB: 'skills' },
  { id: 'maschine', label: 'Maschine', slotA: 'cyber_bioware', slotB: 'matrix' },
  { id: 'magie', label: 'Magie', slotA: 'spells', slotB: 'summoning' },
] as const

export function getActivePresetId(slotA: string, slotB: string): ThemePresetId | null {
  const match = THEME_PRESETS.find((preset) => preset.slotA === slotA && preset.slotB === slotB)
  return match ? match.id : null
}

export const MODULE_CATEGORY_LABELS: Record<ModuleCategory, string> = {
  core: 'Core',
  combat: 'Kampf',
  magic: 'Magie',
  matrix: 'Matrix',
  career: 'Karriere',
  social: 'Sozial',
}

const moduleRegistry = new Map<string, SheetModuleDefinition>()

export function registerModule(definition: SheetModuleDefinition): void {
  moduleRegistry.set(definition.id, definition)
}

export function unregisterModule(id: string): void {
  moduleRegistry.delete(id)
}

/**
 * Registriert alle sechs Preset-Module (`attributes`, `skills`, `cyber_bioware`,
 * `matrix`, `spells` & `summoning`), sofern sie noch nicht in der Registry vorhanden sind.
 */
export function ensurePresetPlaceholders(): void {
  for (const mod of [
    attributesModule,
    skillsModule,
    cyberBiowareModule,
    matrixModule,
    spellsModule,
    summoningModule,
  ]) {
    if (!moduleRegistry.has(mod.id)) {
      registerModule(mod)
    }
  }
}

export function getRegisteredModules(): SheetModuleDefinition[] {
  return Array.from(moduleRegistry.values())
}

export function getVisibleModules(character: Character): SheetModuleDefinition[] {
  return getRegisteredModules().filter((mod) =>
    mod.isVisible ? mod.isVisible(character) : true,
  )
}

export function getModuleById(id: string): SheetModuleDefinition | undefined {
  return moduleRegistry.get(id)
}

// Sofort beim Laden registrieren, damit alle Presets & Dropdowns ohne Fehler laufen.
ensurePresetPlaceholders()
