import { DossierModule } from './dossier/DossierModule'
import { HouseRulesModule } from './houseRules/HouseRulesModule'
import { LogbookModule } from './logbook/LogbookModule'
import { registerModule } from './registry'

/**
 * Registriert alle eingebauten Starter-Module beim App-Start.
 * Zukünftige Detail-Module (Kampf, Magie, Drohnen, Connections, etc.) werden
 * einfach hier mit `registerModule(...)` ergänzt, ohne die Core-Shell anzupassen.
 */
export function registerBuiltInModules(): void {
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
  getModuleById,
  getRegisteredModules,
  getVisibleModules,
  registerModule,
  unregisterModule,
} from './registry'
export type { SheetModuleDefinition, SheetModuleProps } from './registry'
