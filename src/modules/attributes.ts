import type { SheetModuleDefinition } from './registry'
import { AttributesModule } from './attributes/AttributesModule'

export {
  ATTRIBUTE_DEFAULTS,
  CORE_ATTRIBUTE_KEYS,
  calculateInitiative,
  createDefaultAttributeItems,
  formatEssence,
  getAttributeDelta,
  getAttributesData,
  getEffectiveAttribute,
  isCoreAttributeKey,
  readStoredAttributesData,
  roundAttr,
} from './attributes/model'

export type {
  AttributeDefaultMeta,
  AttributeItem,
  AttributeKey,
  AttributesModuleData,
  CoreAttributeKey,
} from './attributes/model'

/**
 * Modul `attributes` (Bereich Mensch).
 * Speichert seine Werte unter `character.modulesData.attributes`.
 */
export const attributesModule: SheetModuleDefinition = {
  id: 'attributes',
  title: 'Attribute',
  icon: 'SlidersHorizontal',
  category: 'core',
  component: AttributesModule,
}
