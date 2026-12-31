# Omae – SR4 Career Companion (PWA)

Karrierefokussierter, offline-fähiger Charakter-Begleiter für **Shadowrun 4 (SR4A)** als Progressive Web App (PWA).

> **Wichtiger Hinweis:** Diese App enthält **keine** geschützten Regeltexte oder vorgefertigten Regelbuch-Datenbanken. Alle Inhalte werden dynamisch von den Nutzern selbst angelegt (mit optionalen Feldern für Buch/Seitenzahl).

## Architektur & Tech-Stack

- **Frontend:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4 (ruhiger Dark-Mode-Wireframe-Look ohne Neon-Effekte oder Schlagschatten)
- **PWA / Offline:** `vite-plugin-pwa` (Web App Manifest + Service Worker, `base: '/Omae-SR4.01D/'` für Hosting über GitHub Pages)
- **Persistenz:** Lokales `IndexedDB` (mit automatischem `localStorage`-Fallback) sowie defensiv validierter **JSON-Export & JSON-Import**
- **Icons:** `lucide-react`

### Responsives Layout

- **Tablet / Desktop (`>= 1024px`):** 3-Spalten-Layout
  - **Spalte 1 (Links, fixiert):** Core-Vitalwerte (`CREATION`/`CAREER` inkl. Snapshot-Übergang, Ampel-Validierungs-Badge, Edge-Tracker mit großen Touch-Buttons, Karma/Nuyen + Schnellbuchung, anklickbare 3-Spalten-Zustandsmonitore mit automatischem Wundmodifikator `-1` je 3 Kästchen sowie **Schnellzugriff-Würfelpools** mit dezentem Wundmodifikator-Hinweis)
  - **Spalte 2 (Slot A) & Spalte 3 (Slot B):** Zwei unabhängige, frei belegbare Modul-Slots mit Tausch-Button (`⇄`)
- **Smartphone (`< 1024px`):** Einspaltige Ansicht mit Bottom-Tabbar (*Vitalwerte*, *Slot A*, *Slot B*)

### Eingebaute Starter-Module

- `attributes` – Attribute (2×4-Raster der 8 Kernattribute mit Basis/Mod. & `#4BCFFA`-Delta-Badge, `EDG` synchron mit `vitals.edgeMax`, `ESS`, `INI` inkl. Durchgängen, `MAG / RES`; `modulesData.attributes`)
- `skills` – Fertigkeiten (Suche, Toggle „Nur gelernte“, einklappbare Fertigkeitsgruppen mit Bruch-Erkennung, Einzelfertigkeiten, Live-Pool & Pin-Button; `modulesData.skills`)
- `cyber_bioware` – Cyber- & Bioware (Essenz-Übersicht mit automatischer SR4-Essenzregel, getrennte Listen & Essenz-Sync; `modulesData.cyberBioware`)
- `matrix` – Matrix (Kommlink-Werte, VR-Modus `AR`/`Cold-Sim`/`Hot-Sim`, Matrix-Zustandsmonitor, Programme & Drohnen; `modulesData.matrix`)
- `spells` – Zaubersprüche (Info-Leiste `MAGIE`/`TRADITION`/`ENTZUGSWIDERSTAND`, einklappbare Kategorien Kampf/Wahrnehmung/Illusion/Heilung/Manipulation; `modulesData.spells`)
- `summoning` – Beschwörungen (Kennzahlen-Leiste, aktive & gebundene Geister mit großem `-`/`+` Dienst-Zähler; `modulesData.summoning`)
- `logbook` – Transaktions-Logbuch (Karma, Nuyen, BP inkl. Filter, Suche, Buch/Seite-Referenz)
- `house_rules` – Quittierte Validierungs-Ausnahmen (widerrufbar) + freie Tischregeln unter `modulesData.house_rules`
- `dossier` – Charakter-Notizen & freie Einträge unter `modulesData.dossier` (ermöglicht direktes Testen des Slot-Wechsels)

## Entwicklung & Build

```bash
npm install
npm run dev      # Lokaler Entwicklungsserver
npm run test     # Unit-Tests (Vitest)
npm run lint     # Oxlint
npm run build    # TypeScript-Prüfung + Produktions-Bundle inkl. Service Worker
```

Durch `base: '/Omae-SR4.01D/'` in `vite.config.ts` wird die PWA passend zum Repository-Pfad gebaut. Der Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) testet, lintet, baut und veröffentlicht `dist/` bei jedem Push auf `main` automatisch auf **GitHub Pages** (`https://zidahya.github.io/Omae-SR4.01D/`).

## Neue Module registrieren

1. Erstelle eine neue Komponente unter `src/modules/<modulname>/`.
2. Registriere das Modul in `src/modules/index.ts` innerhalb von `registerBuiltInModules()`:

```ts
registerModule({
  id: 'mein_modul',
  title: 'Mein Modul',
  icon: 'Crosshair', // Schlüssel aus src/components/common/ModuleIcon.tsx
  category: 'combat', // 'core' | 'combat' | 'magic' | 'matrix' | 'career' | 'social'
  isVisible: (character) => true, // optional
  component: MeinModulComponent,
})
```

3. Fachdaten des Moduls werden isoliert unter `character.modulesData['mein_modul']` gespeichert, ohne das Core-Schema (`src/types/character.ts`) zu verändern.

## Eigene Prüfregeln ergänzen (Soft Validation)

Die App **verbietet nichts**. Verstöße erscheinen im Ampel-Badge und können mit Begründung als `ValidationOverride` quittiert werden. Neue Regeln können über `registerValidationRule` in `src/validation/engine.ts` registriert werden:

```ts
registerValidationRule({
  ruleId: 'MEINE_REGEL_ID',
  category: 'combat',
  title: 'Beispielprüfung',
  evaluate: (character) => [
    // { ruleId, targetId?, category, originalSeverity: 'OK' | 'WARNING' | 'VIOLATION', title, message }
  ],
})
```
