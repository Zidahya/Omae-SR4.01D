import { describe, expect, it } from 'vitest'
import { createDemoCharacter } from './seedCharacter'
import { parseCharacterFromJson, serializeCharacterToJson } from './jsonTransfer'

describe('JSON-Export & Import', () => {
  it('führt einen verlustfreien Roundtrip für den Demo-Charakter durch', () => {
    const original = createDemoCharacter()
    original.validationOverrides.push({
      id: 'ovr_1',
      ruleId: 'NEGATIVE_NUYEN',
      reason: 'Kredit beim Schieber',
      createdAt: '2026-01-01T00:00:00.000Z',
    })

    const json = serializeCharacterToJson(original)
    const parsed = parseCharacterFromJson(json)
    expect(parsed).toEqual(original)
  })

  it('weist ungültiges JSON und fehlerhafte Strukturen mit Fehlermeldung ab', () => {
    expect(() => parseCharacterFromJson('{kaputt')).toThrow(/JSON/i)
    expect(() =>
      parseCharacterFromJson(JSON.stringify({ schemaVersion: 1, mode: 'INVALID' })),
    ).toThrow(/Modus/i)
    expect(() =>
      parseCharacterFromJson(JSON.stringify({ schemaVersion: 0, mode: 'CREATION' })),
    ).toThrow(/schemaVersion/i)
  })
})
