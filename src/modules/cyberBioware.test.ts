import { describe, expect, it } from 'vitest'
import {
  calculateEssenceSummary,
  cyberBiowareModule,
  formatEssence2,
} from './cyberBioware'

describe('Cyber- & Bioware Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(cyberBiowareModule.id).toBe('cyber_bioware')
    expect(cyberBiowareModule.title).toBe('Cyber- & Bioware')
    expect(cyberBiowareModule.category).toBe('core')
  })

  it('berechnet SR4-Essenzregel korrekt (Cyberware dominant, Bioware dominant, gleich & <= 0)', () => {
    // Cyberware dominant: 1.0 + 0.5*0.4 = 1.2 -> 4.80 übrig
    const cyberDom = calculateEssenceSummary([
      { id: '1', name: 'Reflexbooster', category: 'CYBERWARE', grade: 'STANDARD', essenceCost: 1.0, effect: '' },
      { id: '2', name: 'Muskelstraffung', category: 'BIOWARE', grade: 'STANDARD', essenceCost: 0.4, effect: '' },
    ])
    expect(cyberDom.dominant).toBe('CYBERWARE')
    expect(cyberDom.effectiveLoss).toBe(1.2)
    expect(cyberDom.remainingEssence).toBe(4.8)
    expect(formatEssence2(cyberDom.remainingEssence)).toBe('4,80')

    // Bioware dominant: 1.2 + 0.5*0.6 = 1.5 -> 4.50 übrig
    const bioDom = calculateEssenceSummary([
      { id: '1', name: 'Datenbuchse', category: 'CYBERWARE', grade: 'STANDARD', essenceCost: 0.6, effect: '' },
      { id: '2', name: 'Synapsenbeschleuniger', category: 'BIOWARE', grade: 'STANDARD', essenceCost: 1.2, effect: '' },
    ])
    expect(bioDom.dominant).toBe('BIOWARE')
    expect(bioDom.effectiveLoss).toBe(1.5)
    expect(bioDom.remainingEssence).toBe(4.5)

    // Gleichstand: 1.0 + 0.5*1.0 = 1.5 -> 4.50 übrig
    const equal = calculateEssenceSummary([
      { id: '1', name: 'Cyber', category: 'CYBERWARE', grade: 'STANDARD', essenceCost: 1.0, effect: '' },
      { id: '2', name: 'Bio', category: 'BIOWARE', grade: 'STANDARD', essenceCost: 1.0, effect: '' },
    ])
    expect(equal.dominant).toBe('EQUAL')
    expect(equal.effectiveLoss).toBe(1.5)

    // Über 6.0 Verlust -> negative verbleibende Essenz (nicht auf 0 kappen)
    const depleted = calculateEssenceSummary([
      { id: '1', name: 'Vollkörper', category: 'CYBERWARE', grade: 'GEBRAUCHT', essenceCost: 6.5, effect: '' },
    ])
    expect(depleted.remainingEssence).toBe(-0.5)
  })
})
