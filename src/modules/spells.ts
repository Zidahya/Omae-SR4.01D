import type { SheetModuleDefinition } from './registry'
import { SpellsModule } from './spells/SpellsModule'

export {
  SPELL_CATEGORIES,
  SPELL_CATEGORY_LABELS,
  TRADITION_PRESETS,
  calculateDrainFromAttributes,
  createDefaultMagicMeta,
  getSpellsData,
  readStoredSpellsData,
} from './spells/model'

export type {
  MagicMeta,
  SpellCategory,
  SpellItem,
  SpellsModuleData,
  TraditionPreset,
} from './spells/model'

/**
 * Modul `spells` (Bereich Magie).
 * Speichert seine Werte unter `character.modulesData.spells`.
 */
export const spellsModule: SheetModuleDefinition = {
  id: 'spells',
  title: 'Zaubersprüche',
  icon: 'Sparkles',
  category: 'magic',
  component: SpellsModule,
}
