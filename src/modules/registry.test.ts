import { afterEach, describe, expect, it } from 'vitest'
import { createDemoCharacter } from '../storage/seedCharacter'
import {
  ensurePresetPlaceholders,
  getActivePresetId,
  getModuleById,
  getVisibleModules,
  registerModule,
  unregisterModule,
} from './registry'

const DummyComponent = () => null

describe('Module Registry', () => {
  afterEach(() => {
    unregisterModule('test_magic_only')
    unregisterModule('spells')
    ensurePresetPlaceholders()
  })

  it('registriert Module und respektiert optionale isVisible-Filter', () => {
    const creationChar = createDemoCharacter()
    const careerChar = { ...createDemoCharacter(), mode: 'CAREER' as const }

    registerModule({
      id: 'test_magic_only',
      title: 'Karriere-Testmodul',
      icon: 'Sparkles',
      category: 'magic',
      isVisible: (char) => char.mode === 'CAREER',
      component: DummyComponent,
    })

    expect(getModuleById('test_magic_only')?.title).toBe('Karriere-Testmodul')
    expect(getVisibleModules(creationChar).some((m) => m.id === 'test_magic_only')).toBe(false)
    expect(getVisibleModules(careerChar).some((m) => m.id === 'test_magic_only')).toBe(true)
  })

  it('stellt alle sechs Preset-Module standardmäßig als Platzhalter bereit', () => {
    const presetIds = ['attributes', 'skills', 'cyber_bioware', 'matrix', 'spells', 'summoning']
    for (const id of presetIds) {
      expect(getModuleById(id)).toBeDefined()
    }
  })

  it('erkennt aktive Themen-Presets exakt und liefert null bei Abweichung', () => {
    expect(getActivePresetId('attributes', 'skills')).toBe('mensch')
    expect(getActivePresetId('cyber_bioware', 'matrix')).toBe('maschine')
    expect(getActivePresetId('spells', 'summoning')).toBe('magie')
    expect(getActivePresetId('skills', 'attributes')).toBeNull()
    expect(getActivePresetId('spells', 'logbook')).toBeNull()
  })

  it('erlaubt das Überschreiben eines Platzhalters durch ein echtes Modul', () => {
    expect(getModuleById('spells')?.title).toBe('Zaubersprüche')
    registerModule({
      id: 'spells',
      title: 'Zauber (Vollmodul)',
      icon: 'Sparkles',
      category: 'magic',
      component: DummyComponent,
    })
    expect(getModuleById('spells')?.title).toBe('Zauber (Vollmodul)')
  })
})
