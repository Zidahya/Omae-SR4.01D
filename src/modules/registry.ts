import type React from 'react'
import type { Character } from '../types/character'
import type { ModuleCategory, ValidationIssue } from '../types/validation'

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
  component: React.ComponentType<SheetModuleProps>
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
