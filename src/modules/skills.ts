import type { SheetModuleDefinition } from './registry'
import { SkillsModule } from './skills/SkillsModule'

export {
  calculateSkillDicePool,
  getSkillsData,
  isSkillGroupBroken,
  readStoredSkillsData,
  recomputeGroupsBrokenState,
} from './skills/model'

export type { SkillGroup, SkillItem, SkillsModuleData } from './skills/model'

/**
 * Modul `skills` (Bereich Mensch).
 * Speichert seine Werte unter `character.modulesData.skills`.
 */
export const skillsModule: SheetModuleDefinition = {
  id: 'skills',
  title: 'Fertigkeiten',
  icon: 'ListChecks',
  category: 'core',
  component: SkillsModule,
}
