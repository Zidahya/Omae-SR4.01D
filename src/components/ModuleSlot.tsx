import { ArrowLeftRight } from 'lucide-react'
import type { Character } from '../types/character'
import type { ValidationIssue } from '../types/validation'
import {
  MODULE_CATEGORY_LABELS,
  type SheetModuleDefinition,
} from '../modules/registry'
import { ModuleIcon } from './common/ModuleIcon'

interface ModuleSlotProps {
  slotKey: 'A' | 'B'
  selectedModuleId: string
  visibleModules: SheetModuleDefinition[]
  character: Character
  onUpdateCharacter: (updated: Character) => void
  validationIssues: ValidationIssue[]
  onSelectModule: (moduleId: string) => void
  onSwapSlots: () => void
}

/**
 * Unabhängiger Modul-Slot für Spalte 2 (Slot A) und Spalte 3 (Slot B).
 * Rendert das ausgewählte Plugin aus der Module Registry über die feste Schnittstelle.
 */
export function ModuleSlot({
  slotKey,
  selectedModuleId,
  visibleModules,
  character,
  onUpdateCharacter,
  validationIssues,
  onSelectModule,
  onSwapSlots,
}: ModuleSlotProps) {
  const activeModule =
    visibleModules.find((mod) => mod.id === selectedModuleId) ?? visibleModules[0]
  const ActiveComponent = activeModule?.component

  return (
    <section
      id={`module-slot-${slotKey.toLowerCase()}`}
      aria-label={`Modul-Slot ${slotKey}`}
      className="wireframe-card flex min-h-[420px] flex-col overflow-hidden lg:h-[calc(100dvh-5.25rem)]"
    >
      {/* Kompakte, dauerhaft sichtbare Slot-Leiste */}
      <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-app-border bg-app-surface-muted px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="shrink-0 rounded border border-app-border bg-app-bg px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-app-text-muted">
            SLOT {slotKey}
          </span>

          {activeModule && (
            <ModuleIcon
              name={activeModule.icon}
              className="h-4 w-4 shrink-0 text-app-accent"
            />
          )}

          <label htmlFor={`slot-${slotKey.toLowerCase()}-select`} className="sr-only">
            Modul für Slot {slotKey} wählen
          </label>
          <select
            id={`slot-${slotKey.toLowerCase()}-select`}
            value={activeModule?.id ?? ''}
            onChange={(e) => onSelectModule(e.target.value)}
            className="min-w-0 flex-1 rounded border border-app-border-subtle bg-app-bg px-2 py-1 text-sm font-medium text-app-text focus:border-app-accent"
          >
            {visibleModules.map((mod) => (
              <option key={mod.id} value={mod.id}>
                {mod.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {activeModule && (
            <span className="hidden rounded border border-app-border-subtle px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-app-text-muted xl:inline">
              {MODULE_CATEGORY_LABELS[activeModule.category]}
            </span>
          )}
          <button
            id={`slot-${slotKey.toLowerCase()}-swap`}
            type="button"
            onClick={onSwapSlots}
            title="Inhalt von Slot A und Slot B tauschen"
            aria-label="Inhalt von Slot A und Slot B tauschen"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text-muted transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollbarer Modul-Inhalt */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        {ActiveComponent ? (
          <ActiveComponent
            character={character}
            onUpdateCharacter={onUpdateCharacter}
            validationIssues={validationIssues}
          />
        ) : (
          <div className="wireframe-inset p-4 text-sm text-app-text-muted">
            Kein sichtbares Modul registriert.
          </div>
        )}
      </div>
    </section>
  )
}
