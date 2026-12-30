import { createElement, type ComponentType } from 'react'
import type { Character } from '../types/character'
import type { ModuleCategory, ValidationIssue } from '../types/validation'
import { attributesModule } from './attributes'
import { cyberBiowareModule } from './cyberBioware'
import { matrixModule } from './matrix'
import { skillsModule } from './skills'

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

interface PresetModuleMeta {
  id: string
  title: string
  icon: string
  category: ModuleCategory
}

const PRESET_PLACEHOLDER_MODULES: readonly PresetModuleMeta[] = [
  { id: 'spells', title: 'Zauber', icon: 'Sparkles', category: 'magic' },
  { id: 'summoning', title: 'Beschwörung', icon: 'Flame', category: 'magic' },
] as const

function createPlaceholderComponent(
  id: string,
  title: string,
): ComponentType<SheetModuleProps> {
  function PresetPlaceholderModule({ character }: SheetModuleProps) {
    return createElement(
      'div',
      { className: 'wireframe-inset flex flex-col gap-2 p-4' },
      createElement(
        'div',
        { className: 'flex flex-wrap items-center justify-between gap-2' },
        createElement('h3', { className: 'text-sm font-semibold text-app-text' }, title),
        createElement(
          'span',
          {
            className:
              'rounded border border-app-accent/50 bg-app-accent-soft px-2 py-0.5 font-mono text-[11px] text-app-accent',
          },
          `Platzhalter · ${id}`,
        ),
      ),
      createElement(
        'p',
        { className: 'text-xs leading-relaxed text-app-text-muted' },
        'Dieses Modul ist bereits in der ModuleRegistry vorbereitet und wird in einem der nächsten Schritte ausgebaut.',
      ),
      createElement(
        'div',
        { className: 'text-[11px] text-app-text-muted' },
        `Aktiver Runner: ${character.meta.name}`,
      ),
    )
  }

  PresetPlaceholderModule.displayName = `Placeholder_${id}`
  return PresetPlaceholderModule
}

const moduleRegistry = new Map<string, SheetModuleDefinition>()

export function registerModule(definition: SheetModuleDefinition): void {
  moduleRegistry.set(definition.id, definition)
}

export function unregisterModule(id: string): void {
  moduleRegistry.delete(id)
}

/**
 * Registriert die fertigen Module `attributes`, `skills`, `cyber_bioware` & `matrix`
 * sowie schlanke Platzhalter für die verbleibenden Magie-Preset-Module.
 */
export function ensurePresetPlaceholders(): void {
  for (const mod of [attributesModule, skillsModule, cyberBiowareModule, matrixModule]) {
    if (!moduleRegistry.has(mod.id)) {
      registerModule(mod)
    }
  }
  for (const meta of PRESET_PLACEHOLDER_MODULES) {
    if (!moduleRegistry.has(meta.id)) {
      registerModule({
        id: meta.id,
        title: meta.title,
        icon: meta.icon,
        category: meta.category,
        component: createPlaceholderComponent(meta.id, meta.title),
      })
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
