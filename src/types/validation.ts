import type { Character, ValidationOverride } from './character'

export type ValidationSeverity = 'OK' | 'WARNING' | 'VIOLATION' | 'OVERRIDDEN'

export type RuleBaseSeverity = 'OK' | 'WARNING' | 'VIOLATION'

export type ModuleCategory = 'core' | 'combat' | 'magic' | 'matrix' | 'career' | 'social'

export interface ValidationIssue {
  /** Eindeutige ID aus ruleId und optionaler targetId (`${ruleId}::${targetId ?? 'global'}`) */
  id: string
  ruleId: string
  targetId?: string
  category: ModuleCategory
  severity: ValidationSeverity
  originalSeverity: RuleBaseSeverity
  title: string
  message: string
  override?: ValidationOverride
}

export type RawValidationIssue = Omit<ValidationIssue, 'id' | 'severity' | 'override'>

/**
 * Schnittstelle für UI-unabhängige Prüfregeln.
 * Neue Module können eigene Regeln über `registerValidationRule` registrieren.
 */
export interface ValidationRule {
  ruleId: string
  category: ModuleCategory
  title: string
  evaluate: (character: Character) => RawValidationIssue[]
}
