import type { SheetModuleDefinition } from './registry'
import { CyberBiowareModule } from './cyberBioware/CyberBiowareModule'

export {
  IMPLANT_GRADE_LABELS,
  calculateEssenceSummary,
  formatEssence2,
  getCyberBiowareData,
  readStoredCyberBiowareData,
  roundEssence,
} from './cyberBioware/model'

export type {
  CyberBiowareModuleData,
  EssenceSummary,
  ImplantCategory,
  ImplantGrade,
  ImplantItem,
} from './cyberBioware/model'

/**
 * Modul `cyber_bioware` (Bereich Maschine).
 * Speichert seine Werte unter `character.modulesData.cyberBioware`.
 */
export const cyberBiowareModule: SheetModuleDefinition = {
  id: 'cyber_bioware',
  title: 'Cyber- & Bioware',
  icon: 'Cpu',
  category: 'core',
  component: CyberBiowareModule,
}
