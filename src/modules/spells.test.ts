import { describe, expect, it } from 'vitest'
import { createDefaultCharacter, createDemoCharacter } from '../storage/seedCharacter'
import {
  calculateDrainFromAttributes,
  getSpellsData,
  readStoredSpellsData,
  spellsModule,
} from './spells'

describe('Zaubersprüche-Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(spellsModule.id).toBe('spells')
    expect(spellsModule.title).toBe('Zaubersprüche')
    expect(spellsModule.category).toBe('magic')
    expect(spellsModule.icon).toBe('Sparkles')
  })

  it('berechnet den Entzugspool aus Attributformeln inkl. augmented und Modifikatoren', () => {
    const attrs = [
      { key: 'WIL' as const, label: 'Willenskraft', base: 4 },
      { key: 'LOG' as const, label: 'Logik', base: 3, augmented: 5 },
      { key: 'CHA' as const, label: 'Charisma', base: 5 },
    ]
    expect(calculateDrainFromAttributes('WIL + LOG', attrs)).toBe(9)
    expect(calculateDrainFromAttributes('wil + cha + 2', attrs)).toBe(11)
    expect(calculateDrainFromAttributes('WIL + LOG - 1', attrs)).toBe(8)
    expect(calculateDrainFromAttributes('unbekannt', attrs)).toBeNull()
  })

  it('liefert sichere Defaults ohne gespeicherte Daten und normalisiert Array-Importe', () => {
    const empty = createDefaultCharacter()
    expect(readStoredSpellsData(empty)).toBeNull()
    const defaults = getSpellsData(empty)
    expect(defaults.meta.tradition).toBe('Hermetisch')
    expect(defaults.meta.drainAttributes).toBe('WIL + LOG')
    expect(defaults.meta.drainPool).toBe(6)
    expect(defaults.items).toEqual([])

    const legacy = createDefaultCharacter()
    legacy.modulesData.spells = [
      {
        id: 'spl_1',
        name: 'Betäubungsblitz',
        category: 'KAMPF',
        drainCode: '(K/2)+1',
        range: 'BL',
        type: 'M',
        duration: 'S',
      },
      {
        id: 'spl_bad_cat',
        name: 'Licht',
        category: 'UNGUELTIG',
      },
    ]
    const loaded = getSpellsData(legacy)
    expect(loaded.items).toHaveLength(2)
    expect(loaded.items[0].name).toBe('Betäubungsblitz')
    expect(loaded.items[1].category).toBe('KAMPF')

    const demo = createDemoCharacter()
    expect(getSpellsData(demo).meta.drainPool).toBe(8)
  })
})
