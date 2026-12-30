import type { Character, ValidationOverride } from '../types/character'
import type {
  RawValidationIssue,
  ValidationIssue,
  ValidationRule,
  ValidationSeverity,
} from '../types/validation'

const ruleRegistry = new Map<string, ValidationRule>()

/**
 * Registriert eine Prüfregel in der globalen Validierungs-Engine.
 * Zukünftige Module können hier beim Laden eigene Regeln einhängen.
 */
export function registerValidationRule(rule: ValidationRule): void {
  ruleRegistry.set(rule.ruleId, rule)
}

/**
 * Entfernt eine Regel (vor allem für isolierte Unit-Tests hilfreich).
 */
export function unregisterValidationRule(ruleId: string): void {
  ruleRegistry.delete(ruleId)
}

export function getValidationRules(): ValidationRule[] {
  return Array.from(ruleRegistry.values())
}

export function buildIssueId(ruleId: string, targetId?: string): string {
  return `${ruleId}::${targetId ?? 'global'}`
}

export function findMatchingOverride(
  overrides: ValidationOverride[],
  ruleId: string,
  targetId?: string,
): ValidationOverride | undefined {
  const normalizedTarget = targetId ?? undefined
  return overrides.find(
    (entry) =>
      entry.ruleId === ruleId && (entry.targetId ?? undefined) === normalizedTarget,
  )
}

/**
 * Kernregeln für sofort testbare Soft-Validation ohne geschützte Regeltexte.
 */
const CORE_RULES: ValidationRule[] = [
  {
    ruleId: 'EDGE_EXCEEDS_MAX',
    category: 'core',
    title: 'Edge-Limit',
    evaluate: (character) => {
      const { edgeCurrent, edgeMax } = character.vitals
      if (edgeCurrent > edgeMax) {
        return [
          {
            ruleId: 'EDGE_EXCEEDS_MAX',
            category: 'core',
            originalSeverity: 'VIOLATION',
            title: 'Edge aktuell überschreitet Edge max',
            message: `Aktuelles Edge (${edgeCurrent}) liegt über dem Maximum (${edgeMax}). Bitte prüfen oder als temporäre Hausregel freigeben.`,
          },
        ]
      }
      return [
        {
          ruleId: 'EDGE_EXCEEDS_MAX',
          category: 'core',
          originalSeverity: 'OK',
          title: 'Edge im gültigen Bereich',
          message: `Edge ${edgeCurrent} / ${edgeMax} liegt innerhalb des Maximums.`,
        },
      ]
    },
  },
  {
    ruleId: 'NEGATIVE_KARMA',
    category: 'career',
    title: 'Karma-Konto',
    evaluate: (character) => {
      const { karma } = character.vitals
      if (karma < 0) {
        return [
          {
            ruleId: 'NEGATIVE_KARMA',
            category: 'career',
            originalSeverity: 'VIOLATION',
            title: 'Negatives Karma-Guthaben',
            message: `Das Karma-Konto steht bei ${karma}. Vorschüsse müssen vom SL als Hausregel akzeptiert werden.`,
          },
        ]
      }
      return [
        {
          ruleId: 'NEGATIVE_KARMA',
          category: 'career',
          originalSeverity: 'OK',
          title: 'Karma-Konto ausgeglichen',
          message: `Verfügbares Karma: ${karma}.`,
        },
      ]
    },
  },
  {
    ruleId: 'NEGATIVE_NUYEN',
    category: 'career',
    title: 'Nuyen-Konto',
    evaluate: (character) => {
      const { nuyen } = character.vitals
      if (nuyen < 0) {
        return [
          {
            ruleId: 'NEGATIVE_NUYEN',
            category: 'career',
            originalSeverity: 'WARNING',
            title: 'Negatives Nuyen-Guthaben',
            message: `Kontostand beträgt ${nuyen} ¥ (Schulden/Kreditlinie).`,
          },
        ]
      }
      return [
        {
          ruleId: 'NEGATIVE_NUYEN',
          category: 'career',
          originalSeverity: 'OK',
          title: 'Nuyen-Konto gedeckt',
          message: `Aktueller Kontostand: ${nuyen} ¥.`,
        },
      ]
    },
  },
  {
    ruleId: 'CONDITION_MONITOR_OVERFLOW',
    category: 'combat',
    title: 'Zustandsmonitor',
    evaluate: (character) => {
      const { physicalDamage, physicalMax, stunDamage, stunMax } = character.vitals
      const physicalOverflow = physicalDamage > physicalMax
      const stunOverflow = stunDamage > stunMax
      if (physicalOverflow || stunOverflow) {
        const parts: string[] = []
        if (physicalOverflow) {
          parts.push(`Körperlich ${physicalDamage}/${physicalMax}`)
        }
        if (stunOverflow) {
          parts.push(`Geistig ${stunDamage}/${stunMax}`)
        }
        return [
          {
            ruleId: 'CONDITION_MONITOR_OVERFLOW',
            category: 'combat',
            originalSeverity: 'WARNING',
            title: 'Zustandsmonitor-Überlauf',
            message: `Überlauf erkannt (${parts.join(', ')}). Prüfe mögliche Überlaufschaden-Folgen am Tisch.`,
          },
        ]
      }
      return [
        {
          ruleId: 'CONDITION_MONITOR_OVERFLOW',
          category: 'combat',
          originalSeverity: 'OK',
          title: 'Zustandsmonitor im Rahmen',
          message: `Körperlich ${physicalDamage}/${physicalMax}, Geistig ${stunDamage}/${stunMax}.`,
        },
      ]
    },
  },
  {
    ruleId: 'BP_IN_CAREER_MODE',
    category: 'career',
    title: 'BP-Buchungen im Karrieremodus',
    evaluate: (character) => {
      if (character.mode !== 'CAREER') {
        return []
      }
      const cutoff = character.careerSnapshot?.transitionedAt
        ? Date.parse(character.careerSnapshot.transitionedAt)
        : Number.NEGATIVE_INFINITY

      const offending = character.logbook.filter((entry) => {
        if (entry.currency !== 'BP') return false
        const entryTime = Date.parse(entry.timestamp)
        if (Number.isNaN(entryTime) || !Number.isFinite(cutoff)) return true
        return entryTime > cutoff
      })

      if (offending.length === 0) {
        return [
          {
            ruleId: 'BP_IN_CAREER_MODE',
            category: 'career',
            originalSeverity: 'OK',
            title: 'Keine BP-Buchungen nach Karrierestart',
            message: 'Alle Buchungen im Karrieremodus nutzen Karma oder Nuyen.',
          },
        ]
      }

      return offending.map(
        (entry): RawValidationIssue => ({
          ruleId: 'BP_IN_CAREER_MODE',
          targetId: entry.id,
          category: 'career',
          originalSeverity: 'WARNING',
          title: 'BP-Buchung im Karrieremodus',
          message: `Der Eintrag „${entry.reason || 'Ohne Grund'}“ (${entry.amount > 0 ? '+' : ''}${entry.amount} BP) wurde nach dem Wechsel in den Karrieremodus gebucht.`,
        }),
      )
    },
  },
]

for (const rule of CORE_RULES) {
  registerValidationRule(rule)
}

/**
 * Reine, UI-unabhängige Validierung eines Charakters.
 * Die App verbietet nichts – quittierte Verstöße erhalten den Status `OVERRIDDEN`.
 */
export function validateCharacter(
  character: Character,
  rules: ValidationRule[] = getValidationRules(),
): ValidationIssue[] {
  const results: ValidationIssue[] = []

  for (const rule of rules) {
    const rawIssues = rule.evaluate(character)
    for (const raw of rawIssues) {
      const id = buildIssueId(raw.ruleId, raw.targetId)
      const override =
        raw.originalSeverity === 'WARNING' || raw.originalSeverity === 'VIOLATION'
          ? findMatchingOverride(character.validationOverrides, raw.ruleId, raw.targetId)
          : undefined

      const severity: ValidationSeverity = override ? 'OVERRIDDEN' : raw.originalSeverity

      results.push({
        ...raw,
        id,
        severity,
        override,
      })
    }
  }

  return results
}

/**
 * Gibt ausschließlich offene (unquittierte) Warnungen und Verstöße zurück.
 */
export function getUnacknowledgedIssues(issues: ValidationIssue[]): ValidationIssue[] {
  return issues.filter(
    (issue) => issue.severity === 'WARNING' || issue.severity === 'VIOLATION',
  )
}

export function getOverriddenIssues(issues: ValidationIssue[]): ValidationIssue[] {
  return issues.filter((issue) => issue.severity === 'OVERRIDDEN')
}

export function getOkIssues(issues: ValidationIssue[]): ValidationIssue[] {
  return issues.filter((issue) => issue.severity === 'OK')
}

/**
 * Ermittelt die höchste aktive Ampelstufe für das Badge in der Seitenleiste.
 */
export function getBadgeSeverity(
  issues: ValidationIssue[],
): 'OK' | 'WARNING' | 'VIOLATION' {
  const active = getUnacknowledgedIssues(issues)
  if (active.some((issue) => issue.severity === 'VIOLATION')) return 'VIOLATION'
  if (active.some((issue) => issue.severity === 'WARNING')) return 'WARNING'
  return 'OK'
}
