import { attributesModule } from './attributes'
import { cyberBiowareModule } from './cyberBioware'
import { DossierModule } from './dossier/DossierModule'
import { HouseRulesModule } from './houseRules/HouseRulesModule'
import { LogbookModule } from './logbook/LogbookModule'
import { matrixModule } from './matrix'
import { ensurePresetPlaceholders, registerModule } from './registry'
import { skillsModule } from './skills'
import { spellsModule } from './spells'
import { summoningModule } from './summoning'

/**
 * Registriert alle eingebauten Starter-Module beim App-Start.
 * Zukünftige Detail-Module (Kampf, Ausrüstung, Connections, etc.) werden
 * einfach hier mit `registerModule(...)` ergänzt, ohne die Core-Shell anzupassen.
 */
export function registerBuiltInModules(): void {
  registerModule(attributesModule)
  registerModule(skillsModule)
  registerModule(cyberBiowareModule)
  registerModule(matrixModule)
  registerModule(spellsModule)
  registerModule(summoningModule)
  ensurePresetPlaceholders()

  registerModule({
    id: 'logbook',
    title: 'Transaktions-Logbuch',
    icon: 'BookOpen',
    category: 'career',
    component: LogbookModule,
  })

  registerModule({
    id: 'house_rules',
    title: 'Hausregeln & Overrides',
    icon: 'Scale',
    category: 'core',
    component: HouseRulesModule,
  })

  registerModule({
    id: 'dossier',
    title: 'Dossier & Freie Einträge',
    icon: 'FileText',
    category: 'core',
    component: DossierModule,
  })
}

export {
  THEME_PRESETS,
  ensurePresetPlaceholders,
  getActivePresetId,
  getModuleById,
  getRegisteredModules,
  getVisibleModules,
  registerModule,
  unregisterModule,
} from './registry'
export type {
  SheetModuleDefinition,
  SheetModuleProps,
  ThemePreset,
  ThemePresetId,
} from './registry'
