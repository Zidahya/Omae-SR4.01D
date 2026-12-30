import { describe, expect, it } from 'vitest'
import { createDefaultCharacter, createDemoCharacter } from '../storage/seedCharacter'
import { getMatrixData, matrixModule } from './matrix'

describe('Matrix-Modul', () => {
  it('exportiert die korrekten Metadaten', () => {
    expect(matrixModule.id).toBe('matrix')
    expect(matrixModule.title).toBe('Matrix')
    expect(matrixModule.category).toBe('matrix')
  })

  it('liefert sichere Defaults ohne gespeicherte Daten und lädt Demo-Daten sauber', () => {
    const empty = createDefaultCharacter()
    const defaults = getMatrixData(empty)
    expect(defaults.commlink.system).toBe(3)
    expect(defaults.vrMode).toBe('AR')
    expect(defaults.matrixDamageMax).toBe(10)
    expect(defaults.programs).toEqual([])
    expect(defaults.drones).toEqual([])

    const demo = createDemoCharacter()
    const loaded = getMatrixData(demo)
    expect(loaded.programs.length).toBe(3)
    expect(loaded.drones.length).toBe(1)
    expect(loaded.drones[0].name).toBe('Mikro-Aufklärer')
  })
})
