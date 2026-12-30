import type { SheetModuleDefinition } from './registry'
import { MatrixModule } from './matrix/MatrixModule'

export {
  PROGRAM_TYPE_LABELS,
  VR_MODE_LABELS,
  createDefaultMatrixData,
  getMatrixData,
  readStoredMatrixData,
} from './matrix/model'

export type {
  MatrixCommlink,
  MatrixData,
  MatrixDroneItem,
  MatrixProgramItem,
  MatrixProgramType,
  MatrixVrMode,
} from './matrix/model'

/**
 * Modul `matrix` (Bereich Maschine).
 * Speichert seine Werte unter `character.modulesData.matrix`.
 */
export const matrixModule: SheetModuleDefinition = {
  id: 'matrix',
  title: 'Matrix',
  icon: 'Terminal',
  category: 'matrix',
  component: MatrixModule,
}
