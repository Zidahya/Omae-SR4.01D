import type { Character, ValidationOverride } from '../types/character'
import type {
  RawValidationIssue,
  ValidationIssue,
  ValidationRule,
  ValidationSeverity,
} from '../types/validation'
import {
  getEffectiveAttribute,
  readStoredAttributesData,
} from '../modules/attributes/model'
import {
  calculateEssenceSummary,
  readStoredCyberBiowareData,
} from '../modules/cyberBioware/model'
import {
  isSkillGroupBroken,
  readStoredSkillsData,
} from '../modules/skills/model'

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
  {
    ruleId: 'ESSENCE_DEPLETED',
    category: 'core',
    title: 'Essenz-Untergrenze',
    evaluate: (character) => {
      const attrData = readStoredAttributesData(character)
      const attrEss = attrData?.items.find((attr) => attr.key === 'ESS')
      const cyberData = readStoredCyberBiowareData(character)

      const hasAttrEss = Boolean(attrEss)
      const hasImplants = Boolean(cyberData && cyberData.items.length > 0)
      if (!hasAttrEss && !hasImplants) return []

      const attrEssValue = attrEss ? getEffectiveAttribute(attrEss) : undefined
      const implantRemaining = hasImplants
        ? calculateEssenceSummary(cyberData!.items, 6).remainingEssence
        : undefined

      const essValue =
        implantRemaining !== undefined && attrEssValue !== undefined
          ? Math.min(implantRemaining, attrEssValue)
          : implantRemaining ?? attrEssValue!

      if (essValue <= 0) {
        return [
          {
            ruleId: 'ESSENCE_DEPLETED',
            category: 'core',
            originalSeverity: 'VIOLATION',
            title: 'Essenz auf 0 oder darunter',
            message: `Aktuelle Essenz beträgt ${essValue}. Ein Charakter mit Essenz <= 0 gilt regeltechnisch als nicht mehr lebensfähig – bitte prüfen oder als Hausregel quittieren.`,
          },
        ]
      }
      return [
        {
          ruleId: 'ESSENCE_DEPLETED',
          category: 'core',
          originalSeverity: 'OK',
          title: 'Essenz im gültigen Bereich',
          message: `Aktuelle Essenz: ${essValue}.`,
        },
      ]
    },
  },
  {
    ruleId: 'CREATION_SKILL_OVER_CAP',
    category: 'core',
    title: 'Fertigkeitslimit (CREATION)',
    evaluate: (character) => {
      if (character.mode !== 'CREATION') return []
      const data = readStoredSkillsData(character)
      if (!data || (data.items.length === 0 && data.groups.length === 0)) return []

      const overCapItems = data.items.filter((skill) => skill.rating > 6)
      const overCapGroups = data.groups.filter((group) => group.rating > 6)
      if (overCapItems.length === 0 && overCapGroups.length === 0) {
        return [
          {
            ruleId: 'CREATION_SKILL_OVER_CAP',
            category: 'core',
            originalSeverity: 'OK',
            title: 'Fertigkeiten im Erschaffungs-Limit',
            message: 'Alle Fertigkeiten und Gruppen liegen bei Stufe 6 oder darunter.',
          },
        ]
      }

      const itemIssues = overCapItems.map(
        (skill): RawValidationIssue => ({
          ruleId: 'CREATION_SKILL_OVER_CAP',
          targetId: skill.id,
          category: 'core',
          originalSeverity: 'WARNING',
          title: 'Fertigkeit über Stufe 6 (CREATION)',
          message: `Die Fertigkeit „${skill.name}“ hat Stufe ${skill.rating} und liegt damit über dem üblichen Erschaffungs-Limit von 6.`,
        }),
      )
      const groupIssues = overCapGroups.map(
        (group): RawValidationIssue => ({
          ruleId: 'CREATION_SKILL_OVER_CAP',
          targetId: group.id,
          category: 'core',
          originalSeverity: 'WARNING',
          title: 'Fertigkeitsgruppe über Stufe 6 (CREATION)',
          message: `Die Fertigkeitsgruppe „${group.name}“ hat Stufe ${group.rating} und liegt damit über dem üblichen Erschaffungs-Limit von 6.`,
        }),
      )

      return [...groupIssues, ...itemIssues]
    },
  },
  {
    ruleId: 'BROKEN_SKILL_GROUP',
    category: 'core',
    title: 'Fertigkeitsgruppen',
    evaluate: (character) => {
      const data = readStoredSkillsData(character)
      if (!data || data.groups.length === 0) return []

      const brokenGroups = data.groups.filter((group) => {
        if (group.rating <= 0) return false
        const members = data.items.filter((item) => item.groupId === group.id)
        return isSkillGroupBroken(group, members)
      })

      if (brokenGroups.length === 0) {
        return [
          {
            ruleId: 'BROKEN_SKILL_GROUP',
            category: 'core',
            originalSeverity: 'OK',
            title: 'Fertigkeitsgruppen konsistent',
            message: 'Keine gesteigerte Fertigkeitsgruppe ist aufgebrochen.',
          },
        ]
      }

      return brokenGroups.map(
        (group): RawValidationIssue => ({
          ruleId: 'BROKEN_SKILL_GROUP',
          targetId: group.id,
          category: 'core',
          originalSeverity: 'WARNING',
          title: 'Fertigkeitsgruppe aufgebrochen',
          message: `Die gesteigerte Gruppe „${group.name}“ (Stufe ${group.rating}) wurde durch eine abweichende Fertigkeitsstufe oder Spezialisierung aufgebrochen.`,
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
