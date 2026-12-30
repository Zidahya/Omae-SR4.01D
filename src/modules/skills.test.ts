import { describe, expect, it } from 'vitest'
import { createDemoCharacter } from '../storage/seedCharacter'
import { getAttributesData } from './attributes'
import {
  calculateSkillDicePool,
  isSkillGroupBroken,
  recomputeGroupsBrokenState,
  skillsModule,
} from './skills'

describe('Fertigkeiten-Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(skillsModule.id).toBe('skills')
    expect(skillsModule.title).toBe('Fertigkeiten')
    expect(skillsModule.category).toBe('core')
  })

  it('berechnet den Gesamtwürfelpool mit modifiziertem Attributwert', () => {
    const char = createDemoCharacter()
    const attrs = getAttributesData(char).items // GES: base 5, augmented 6
    const result = calculateSkillDicePool(
      { id: 's1', name: 'Infiltration', rating: 4, linkedAttribute: 'GES' },
      attrs,
    )
    expect(result).toEqual({ pool: 10, attrBase: 5, attrEffective: 6 })
  })

  it('erkennt aufgebrochene Gruppen bei abweichender Stufe oder Spezialisierung', () => {
    const group = { id: 'sg1', name: 'Heimlichkeit', rating: 4 }
    const intact = [
      { id: 's1', name: 'Infiltration', groupId: 'sg1', rating: 4, linkedAttribute: 'GES' as const },
      { id: 's2', name: 'Verkleiden', groupId: 'sg1', rating: 4, linkedAttribute: 'INT' as const },
    ]
    expect(isSkillGroupBroken(group, intact)).toBe(false)

    const diffRating = [
      { id: 's1', name: 'Infiltration', groupId: 'sg1', rating: 5, linkedAttribute: 'GES' as const },
      intact[1],
    ]
    expect(isSkillGroupBroken(group, diffRating)).toBe(true)
    expect(recomputeGroupsBrokenState([group], diffRating)[0].isBroken).toBe(true)

    const withSpec = [
      {
        id: 's1',
        name: 'Infiltration',
        groupId: 'sg1',
        rating: 4,
        linkedAttribute: 'GES' as const,
        specialization: 'Stadt',
      },
      intact[1],
    ]
    expect(isSkillGroupBroken(group, withSpec)).toBe(true)
    expect(recomputeGroupsBrokenState([group], withSpec)[0].isBroken).toBe(true)

    // Gruppenstufe 0 gilt nicht als aufgebrochen
    expect(isSkillGroupBroken({ id: 'sg0', name: 'Neu', rating: 0 }, diffRating)).toBe(false)
  })
})
