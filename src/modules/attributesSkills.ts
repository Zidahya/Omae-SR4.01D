import type { SheetModuleDefinition } from './registry'
import { AttributesSkillsModule } from './attributesSkills/AttributesSkillsModule'

export {
  ATTRIBUTE_META,
  calculateSkillPool,
  createDefaultAttributes,
  getAttributesSkillsData,
  getEffectiveAttributeValue,
  readStoredAttributesSkillsData,
  roundClean,
} from './attributesSkills/model'

export type {
  AttributeEntry,
  AttributeKey,
  AttributeMeta,
  AttributesSkillsData,
  SkillEntry,
} from './attributesSkills/model'

/**
 * Modul-Definition für „Attribute & Fertigkeiten“.
 * Fachdaten liegen unter `character.modulesData.attributesSkills`.
 */
export const attributesSkillsModule: SheetModuleDefinition = {
  id: 'attributes_skills',
  title: 'Attribute & Fertigkeiten',
  icon: 'SlidersHorizontal',
  category: 'core',
  component: AttributesSkillsModule,
}
