import type { SheetModuleDefinition } from './registry'
import { SummoningModule } from './summoning/SummoningModule'

export {
  ASTRAL_STATUS_OPTIONS,
  calculateSummoningMetrics,
  clampSpiritServices,
  getSummoningData,
  readStoredSummoningData,
} from './summoning/model'

export type {
  SpiritItem,
  SummoningMetrics,
  SummoningModuleData,
} from './summoning/model'

/**
 * Modul `summoning` (Bereich Magie).
 * Speichert seine Werte unter `character.modulesData.summoning`.
 */
export const summoningModule: SheetModuleDefinition = {
  id: 'summoning',
  title: 'Beschwörungen',
  icon: 'Flame',
  category: 'magic',
  component: SummoningModule,
}
