import { afterEach, describe, expect, it } from 'vitest'
import { createDemoCharacter } from '../storage/seedCharacter'
import {
  getModuleById,
  getVisibleModules,
  registerModule,
  unregisterModule,
} from './registry'

const DummyComponent = () => null

describe('Module Registry', () => {
  afterEach(() => {
    unregisterModule('test_magic_only')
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
})
