import { describe, expect, it } from 'vitest'
import { createDefaultCharacter, createDemoCharacter } from '../storage/seedCharacter'
import {
  calculateSummoningMetrics,
  clampSpiritServices,
  getSummoningData,
  readStoredSummoningData,
  summoningModule,
} from './summoning'

describe('Beschwörungen-Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(summoningModule.id).toBe('summoning')
    expect(summoningModule.title).toBe('Beschwörungen')
    expect(summoningModule.category).toBe('magic')
    expect(summoningModule.icon).toBe('Flame')
  })

  it('begrenzt Dienste sauber auf [0, servicesMax]', () => {
    expect(clampSpiritServices(5, 3)).toEqual({ servicesRemaining: 3, servicesMax: 3 })
    expect(clampSpiritServices(-2, 4)).toEqual({ servicesRemaining: 0, servicesMax: 4 })
    expect(clampSpiritServices(2, -1)).toEqual({ servicesRemaining: 0, servicesMax: 0 })
  })

  it('berechnet Kennzahlen aus Attributen, Fertigkeiten, Spells-Entzug und expliziten Overrides', () => {
    const char = createDefaultCharacter()
    char.modulesData = {
      attributes: {
        items: [
          { key: 'MAG', label: 'Magie', base: 5, augmented: 6 },
          { key: 'WIL', label: 'Willenskraft', base: 4 },
          { key: 'CHA', label: 'Charisma', base: 5 },
        ],
        initiativePasses: 1,
      },
      skills: {
        groups: [],
        items: [
          { id: 'sk_s', name: 'Beschwören', rating: 4, linkedAttribute: 'INT' },
          { id: 'sk_b', name: 'Binden', rating: 3, linkedAttribute: 'INT' },
        ],
      },
      summoning: {
        spirits: [
          {
            id: 'spi_1',
            nameOrType: 'Geist des Feuers',
            force: 4,
            servicesRemaining: 2,
            servicesMax: 2,
            isBound: false,
            astralStatus: 'Astral präsent',
          },
          {
            id: 'spi_2',
            nameOrType: 'Geist der Erde',
            force: 5,
            servicesRemaining: 4,
            servicesMax: 3, // wird auf 3 geclampt
            isBound: true,
            astralStatus: 'Auf Abruf',
          },
        ],
      },
    }

    const loaded = getSummoningData(char)
    expect(loaded.spirits[1].servicesRemaining).toBe(3)

    const derived = calculateSummoningMetrics(char, loaded)
    expect(derived.summoningPool).toBe(10) // MAG(6) + Beschwören(4)
    expect(derived.bindingPool).toBe(9) // MAG(6) + Binden(3)
    expect(derived.drainPool).toBe(9) // WIL(4) + CHA(5)
    expect(derived.totalCount).toBe(2)
    expect(derived.activeCount).toBe(1)
    expect(derived.boundCount).toBe(1)

    // Mit gespeichertem spells.meta.drainPool übernimmt Entzug diesen Wert als Standard
    char.modulesData.spells = {
      meta: { tradition: 'Hermetisch', drainAttributes: 'WIL + LOG', drainPool: 11 },
      items: [],
    }
    expect(calculateSummoningMetrics(char, loaded).drainPool).toBe(11)

    // Explizite Overrides haben Vorrang
    char.modulesData.summoning = {
      ...loaded,
      summoningPool: 12,
      bindingPool: 8,
      drainPool: 10,
    }
    const overridden = calculateSummoningMetrics(char)
    expect(overridden.summoningPool).toBe(12)
    expect(overridden.bindingPool).toBe(8)
    expect(overridden.drainPool).toBe(10)

    const empty = createDefaultCharacter()
    expect(readStoredSummoningData(empty)).toBeNull()
    expect(getSummoningData(createDemoCharacter()).spirits).toEqual([])
  })
})
