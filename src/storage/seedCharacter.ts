import { CURRENT_SCHEMA_VERSION, type Character } from '../types/character'
import { createId } from '../utils/format'

/**
 * Erstellt einen leeren neuen Runner im CREATION-Modus.
 */
export function createDefaultCharacter(name = 'Neuer Runner'): Character {
  const now = new Date().toISOString()
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    mode: 'CREATION',
    meta: {
      id: createId('char'),
      name,
      metatype: 'Mensch',
      archetype: '',
      notes: '',
      updatedAt: now,
    },
    vitals: {
      edgeCurrent: 2,
      edgeMax: 2,
      karma: 0,
      nuyen: 0,
      physicalDamage: 0,
      physicalMax: 10,
      stunDamage: 0,
      stunMax: 10,
    },
    logbook: [],
    validationOverrides: [],
    modulesData: {},
  }
}

/**
 * Originaler Beispiel-Charakter für den ersten Start.
 * Enthält ausschließlich freie Beispieldaten – keine geschützten Regeltexte.
 */
export function createDemoCharacter(): Character {
  const now = Date.now()
  const iso = (offsetMinutes: number) => new Date(now + offsetMinutes * 60_000).toISOString()

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    mode: 'CREATION',
    meta: {
      id: 'char_demo_kestrel',
      name: 'Kestrel',
      metatype: 'Elfe',
      archetype: 'Infiltratorin',
      notes:
        'Beispiel-Charakter für den ersten Start. Alle Werte sind frei editierbar – die Soft-Validation blockiert nichts.',
      updatedAt: iso(0),
    },
    vitals: {
      edgeCurrent: 3,
      edgeMax: 4,
      karma: 7,
      nuyen: 4250,
      physicalDamage: 3, // Zeigt direkt den automatischen Wundmodifikator -1
      physicalMax: 10,
      stunDamage: 0,
      stunMax: 10,
    },
    logbook: [
      {
        id: 'log_demo_1',
        timestamp: iso(-120),
        currency: 'BP',
        amount: 400,
        reason: 'Startbudget Charaktererstellung (Beispiel)',
        tag: 'Erschaffung',
      },
      {
        id: 'log_demo_2',
        timestamp: iso(-45),
        currency: 'NUYEN',
        amount: 5000,
        reason: 'Startguthaben nach Erschaffung',
        tag: 'Start',
      },
      {
        id: 'log_demo_3',
        timestamp: iso(-20),
        currency: 'NUYEN',
        amount: -750,
        reason: 'Werkzeugset & Ersatzkleidung',
        tag: 'Ausrüstung',
      },
      {
        id: 'log_demo_4',
        timestamp: iso(-10),
        currency: 'KARMA',
        amount: 7,
        reason: 'Erster Einführungsauftrag abgeschlossen',
        tag: 'Run',
      },
    ],
    validationOverrides: [],
    modulesData: {
      dossier: {
        entries: [
          {
            id: 'dos_demo_1',
            kind: 'Ausrüstung',
            label: 'Kommlink (Beispiel-Eintrag)',
            value: 'Stufe 3',
            notes: 'Eigenständig erfasstes Beispiel-Objekt ohne Regeltext.',
            sourceRef: {
              book: 'Eigenes Notizbuch',
              page: '12',
            },
          },
        ],
      },
      house_rules: {
        tableRules: [],
      },
    },
  }
}
