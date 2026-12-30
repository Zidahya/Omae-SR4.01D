import { describe, expect, it } from 'vitest'
import { createDemoCharacter } from '../storage/seedCharacter'
import {
  attributesModule,
  calculateInitiative,
  formatEssence,
  getAttributeDelta,
  getAttributesData,
} from './attributes'

describe('Attribute-Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(attributesModule.id).toBe('attributes')
    expect(attributesModule.title).toBe('Attribute')
    expect(attributesModule.category).toBe('core')
  })

  it('synchronisiert EDG.base mit character.vitals.edgeMax', () => {
    const char = createDemoCharacter()
    char.vitals.edgeMax = 6
    const data = getAttributesData(char)
    const edg = data.items.find((item) => item.key === 'EDG')
    expect(edg?.base).toBe(6)
  })

  it('berechnet Delta, Essenz-Format und Initiative inkl. Modifikator & Durchgängen', () => {
    expect(getAttributeDelta({ key: 'GES', label: 'Geschicklichkeit', base: 5, augmented: 7 })).toBe(2)
    expect(getAttributeDelta({ key: 'KON', label: 'Konstitution', base: 3 })).toBe(0)
    expect(formatEssence(5.4)).toBe('5,4')
    expect(formatEssence(6)).toBe('6,0')

    const char = createDemoCharacter()
    const data = getAttributesData(char)
    const withAug = data.items.map((item) =>
      item.key === 'REA' ? { ...item, base: 4, augmented: 6 } : item,
    )
    expect(calculateInitiative(withAug, 2, 1)).toEqual({
      baseIni: 9,
      effectiveIni: 12,
      delta: 3,
      passes: 2,
    })
  })
})
