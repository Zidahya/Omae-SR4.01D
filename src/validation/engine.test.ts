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

  it('meldet ESS <= 0 als VIOLATION und überspringt die Regel ohne gepflegte Attribute', () => {
    const empty = createDemoCharacter()
    empty.modulesData = {}
    expect(validateCharacter(empty).some((i) => i.ruleId === 'ESSENCE_DEPLETED')).toBe(false)

    const char = createDemoCharacter()
    const data = char.modulesData.attributes as {
      items: Array<{ key: string; label: string; base: number; augmented?: number }>
    }
    data.items = data.items.map((a) => (a.key === 'ESS' ? { ...a, base: 0 } : a))

    const issues = validateCharacter(char)
    const essIssue = issues.find((i) => i.ruleId === 'ESSENCE_DEPLETED')
    expect(essIssue?.severity).toBe('VIOLATION')
    expect(getBadgeSeverity(issues)).toBe('VIOLATION')
  })

  it('warnt im CREATION-Modus bei Fertigkeit > 6 (inkl. Override) und schweigt im CAREER-Modus', () => {
    const char = createDemoCharacter()
    const data = char.modulesData.skills as {
      groups: Array<{ id: string; name: string; rating: number }>
      items: Array<{ id: string; name: string; rating: number; linkedAttribute: string }>
    }
    data.items.push({ id: 'sk_over', name: 'Athletik', rating: 7, linkedAttribute: 'STR' })

    const creationIssues = getUnacknowledgedIssues(validateCharacter(char))
    expect(
      creationIssues.some(
        (i) =>
          i.ruleId === 'CREATION_SKILL_OVER_CAP' &&
          i.targetId === 'sk_over' &&
          i.severity === 'WARNING',
      ),
    ).toBe(true)

    char.validationOverrides.push({
      id: 'ovr_skill_7',
      ruleId: 'CREATION_SKILL_OVER_CAP',
      targetId: 'sk_over',
      reason: 'Gabe Begabung vom SL erlaubt',
      createdAt: new Date().toISOString(),
    })
    expect(
      getUnacknowledgedIssues(validateCharacter(char)).some(
        (i) => i.ruleId === 'CREATION_SKILL_OVER_CAP',
      ),
    ).toBe(false)

    char.validationOverrides = []
    char.mode = 'CAREER'
    expect(
      validateCharacter(char).some((i) => i.ruleId === 'CREATION_SKILL_OVER_CAP'),
    ).toBe(false)
  })

  it('meldet aufgebrochene Fertigkeitsgruppen als WARNING mit targetId und unterstützt Overrides', () => {
    const char = createDemoCharacter()
    expect(
      getUnacknowledgedIssues(validateCharacter(char)).some(
        (i) => i.ruleId === 'BROKEN_SKILL_GROUP',
      ),
    ).toBe(false)

    const skillsData = char.modulesData.skills as {
      groups: Array<{ id: string; name: string; rating: number; isBroken?: boolean }>
      items: Array<{
        id: string
        name: string
        groupId?: string
        rating: number
        linkedAttribute: string
        specialization?: string
      }>
    }
    skillsData.items = skillsData.items.map((item) =>
      item.id === 'sk_demo_infil' ? { ...item, rating: 5 } : item,
    )

    const open = getUnacknowledgedIssues(validateCharacter(char))
    expect(
      open.some(
        (i) =>
          i.ruleId === 'BROKEN_SKILL_GROUP' &&
          i.targetId === 'sg_demo_stealth' &&
          i.severity === 'WARNING',
      ),
    ).toBe(true)

    char.validationOverrides.push({
      id: 'ovr_broken_stealth',
      ruleId: 'BROKEN_SKILL_GROUP',
      targetId: 'sg_demo_stealth',
      reason: 'Im Spielverlauf gezielt einzeln gesteigert',
      createdAt: new Date().toISOString(),
    })

    expect(
      getUnacknowledgedIssues(validateCharacter(char)).some(
        (i) => i.ruleId === 'BROKEN_SKILL_GROUP',
      ),
    ).toBe(false)
  })

  it('meldet ESSENCE_DEPLETED aus cyberBioware-Implantaten auch ohne Attribut-Eintrag', () => {
    const char = createDemoCharacter()
    char.modulesData = {
      cyberBioware: {
        items: [
          {
            id: 'imp_heavy',
            name: 'Vollausbau',
            category: 'CYBERWARE',
            grade: 'STANDARD',
            essenceCost: 6.2,
            effect: 'Testüberlauf',
          },
        ],
      },
    }

    const issues = validateCharacter(char)
    const ess = issues.find((i) => i.ruleId === 'ESSENCE_DEPLETED')
    expect(ess?.severity).toBe('VIOLATION')
    expect(getBadgeSeverity(issues)).toBe('VIOLATION')

    char.validationOverrides.push({
      id: 'ovr_ess_cyb',
      ruleId: 'ESSENCE_DEPLETED',
      reason: 'Cyberzombie-Hausregel',
      createdAt: new Date().toISOString(),
    })
    expect(
      getUnacknowledgedIssues(validateCharacter(char)).some(
        (i) => i.ruleId === 'ESSENCE_DEPLETED',
      ),
    ).toBe(false)
  })
})
