import { describe, expect, it } from 'vitest'
import { createDemoCharacter } from '../storage/seedCharacter'
import {
  getBadgeSeverity,
  getUnacknowledgedIssues,
  validateCharacter,
} from './engine'

describe('Soft-Validation-Engine', () => {
  it('meldet für den Demo-Charakter ohne Verstöße OK', () => {
    const demo = createDemoCharacter()
    const issues = validateCharacter(demo)
    expect(getUnacknowledgedIssues(issues)).toHaveLength(0)
    expect(getBadgeSeverity(issues)).toBe('OK')
  })

  it('erkennt Edge aktuell > Edge max als VIOLATION und akzeptiert Override', () => {
    const char = createDemoCharacter()
    char.vitals.edgeCurrent = char.vitals.edgeMax + 1

    const initialIssues = validateCharacter(char)
    expect(getBadgeSeverity(initialIssues)).toBe('VIOLATION')
    expect(getUnacknowledgedIssues(initialIssues).map((i) => i.ruleId)).toContain(
      'EDGE_EXCEEDS_MAX',
    )

    char.validationOverrides.push({
      id: 'ovr_test_1',
      ruleId: 'EDGE_EXCEEDS_MAX',
      reason: 'Temporärer Boost durch SL-Entscheid',
      createdAt: new Date().toISOString(),
    })

    const overriddenIssues = validateCharacter(char)
    expect(getUnacknowledgedIssues(overriddenIssues)).toHaveLength(0)
    expect(getBadgeSeverity(overriddenIssues)).toBe('OK')
    const matched = overriddenIssues.find((i) => i.ruleId === 'EDGE_EXCEEDS_MAX')
    expect(matched?.severity).toBe('OVERRIDDEN')
    expect(matched?.override?.reason).toBe('Temporärer Boost durch SL-Entscheid')
  })

  it('erkennt negatives Karma (VIOLATION), negative Nuyen (WARNING) und Überlauf (WARNING)', () => {
    const char = createDemoCharacter()
    char.vitals.karma = -2
    char.vitals.nuyen = -100
    char.vitals.physicalDamage = char.vitals.physicalMax + 1

    const open = getUnacknowledgedIssues(validateCharacter(char))
    const ids = open.map((i) => i.ruleId)
    expect(ids).toContain('NEGATIVE_KARMA')
    expect(ids).toContain('NEGATIVE_NUYEN')
    expect(ids).toContain('CONDITION_MONITOR_OVERFLOW')
  })

  it('unterstützt targetId-spezifische Overrides für BP-Buchungen im CAREER-Modus', () => {
    const char = createDemoCharacter()
    const baseTime = Date.now()
    char.mode = 'CAREER'
    char.careerSnapshot = {
      transitionedAt: new Date(baseTime + 60_000).toISOString(),
      karmaAtStart: 7,
      nuyenAtStart: 4250,
      edgeMaxAtStart: 4,
    }
    char.logbook.push({
      id: 'log_bp_after',
      timestamp: new Date(baseTime + 120_000).toISOString(),
      currency: 'BP',
      amount: 5,
      reason: 'Nachträglicher Vorteil',
    })

    const before = getUnacknowledgedIssues(validateCharacter(char))
    expect(before.some((i) => i.ruleId === 'BP_IN_CAREER_MODE' && i.targetId === 'log_bp_after')).toBe(true)

    char.validationOverrides.push({
      id: 'ovr_bp_target',
      ruleId: 'BP_IN_CAREER_MODE',
      targetId: 'log_bp_after',
      reason: 'Nachtrag aus Erschaffung genehmigt',
      createdAt: new Date(baseTime + 180_000).toISOString(),
    })

    const after = getUnacknowledgedIssues(validateCharacter(char))
    expect(after.some((i) => i.ruleId === 'BP_IN_CAREER_MODE')).toBe(false)
  })
})
