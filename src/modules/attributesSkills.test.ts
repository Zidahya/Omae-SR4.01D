import { describe, expect, it } from 'vitest'
import { createDefaultCharacter, createDemoCharacter } from '../storage/seedCharacter'
import {
  attributesSkillsModule,
  calculateSkillPool,
  createDefaultAttributes,
  readStoredAttributesSkillsData,
} from './attributesSkills'

describe('Attribute & Fertigkeiten Modul', () => {
  it('exportiert die korrekten Metadaten für die ModuleRegistry', () => {
    expect(attributesSkillsModule.id).toBe('attributes_skills')
    expect(attributesSkillsModule.title).toBe('Attribute & Fertigkeiten')
    expect(attributesSkillsModule.category).toBe('core')
  })

  it('liefert null, solange keine Moduldaten gespeichert sind', () => {
    const empty = createDefaultCharacter()
    expect(readStoredAttributesSkillsData(empty)).toBeNull()

    const legacy = createDemoCharacter()
    legacy.modulesData = {
      attributesSkills: {
        attributes: [{ key: 'INT', label: 'Intuition', base: 5 }],
        skills: [
          { id: 's_leg_1', name: 'Wahrnehmung', rating: 4, linkedAttribute: 'INT' },
          { id: 's_leg_2', name: 'Heimlichkeit', rating: 3, linkedAttribute: 'GES' },
        ],
      },
    }
    const stored = readStoredAttributesSkillsData(legacy)
    expect(stored).not.toBeNull()
    expect(stored?.skills.length).toBeGreaterThanOrEqual(2)
  })

  it('berechnet Gesamtwürfelpools mit Basis-, modifiziertem oder ohne Attribut', () => {
    const attrs = createDefaultAttributes(4).map((attr) =>
      attr.key === 'GES'
        ? { ...attr, base: 4, augmented: 6 }
        : attr.key === 'INT'
          ? { ...attr, base: 5 }
          : attr,
    )

    expect(
      calculateSkillPool(
        { id: 's1', name: 'Pistolen', rating: 4, linkedAttribute: 'GES' },
        attrs,
      ),
    ).toEqual({ total: 10, attributeValue: 6 })

    expect(
      calculateSkillPool(
        { id: 's2', name: 'Wahrnehmung', rating: 3, linkedAttribute: 'INT' },
        attrs,
      ),
    ).toEqual({ total: 8, attributeValue: 5 })

    expect(
      calculateSkillPool({ id: 's3', name: 'Freie Probe', rating: 5 }, attrs),
    ).toEqual({ total: 5, attributeValue: null })
  })
})
