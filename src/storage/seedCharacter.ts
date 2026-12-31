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
    quickPools: [],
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
    quickPools: [
      {
        id: 'qp_demo_1',
        name: 'Wahrnehmung',
        pool: 9,
      },
      {
        id: 'qp_demo_2',
        name: 'Ausweichen',
        pool: 8,
      },
    ],
    modulesData: {
      attributes: {
        items: [
          { key: 'KON', label: 'Konstitution', base: 3 },
          { key: 'GES', label: 'Geschicklichkeit', base: 5, augmented: 6 },
          { key: 'REA', label: 'Reaktion', base: 4 },
          { key: 'STR', label: 'Stärke', base: 3 },
          { key: 'CHA', label: 'Charisma', base: 4 },
          { key: 'INT', label: 'Intuition', base: 5 },
          { key: 'LOG', label: 'Logik', base: 4 },
          { key: 'WIL', label: 'Willenskraft', base: 4 },
          { key: 'EDG', label: 'Edge', base: 4 },
          { key: 'ESS', label: 'Essenz', base: 5.4 },
          { key: 'MAG', label: 'Magie', base: 0 },
          { key: 'RES', label: 'Resonanz', base: 0 },
        ],
        initiativePasses: 1,
      },
      skills: {
        groups: [
          { id: 'sg_demo_stealth', name: 'Heimlichkeit', rating: 4 },
          { id: 'sg_demo_athletics', name: 'Athletik', rating: 2 },
        ],
        items: [
          {
            id: 'sk_demo_infil',
            name: 'Infiltration',
            groupId: 'sg_demo_stealth',
            rating: 4,
            linkedAttribute: 'GES',
          },
          {
            id: 'sk_demo_disguise',
            name: 'Verkleiden',
            groupId: 'sg_demo_stealth',
            rating: 4,
            linkedAttribute: 'INT',
          },
          {
            id: 'sk_demo_climbing',
            name: 'Klettern',
            groupId: 'sg_demo_athletics',
            rating: 2,
            linkedAttribute: 'STR',
          },
          {
            id: 'sk_demo_running',
            name: 'Laufen',
            groupId: 'sg_demo_athletics',
            rating: 2,
            linkedAttribute: 'STR',
          },
          {
            id: 'sk_demo_perception',
            name: 'Wahrnehmung',
            rating: 4,
            linkedAttribute: 'INT',
          },
          {
            id: 'sk_demo_dodge',
            name: 'Ausweichen',
            rating: 4,
            linkedAttribute: 'REA',
          },
          {
            id: 'sk_demo_pistols',
            name: 'Pistolen',
            rating: 3,
            linkedAttribute: 'GES',
            specialization: 'Halbautomatik',
          },
          {
            id: 'sk_demo_hacking',
            name: 'Hacking',
            rating: 0,
            linkedAttribute: 'LOG',
          },
        ],
      },
      cyberBioware: {
        items: [
          {
            id: 'imp_demo_1',
            name: 'Bild- & Audioverbindung',
            category: 'CYBERWARE',
            grade: 'ALPHA',
            essenceCost: 0.5,
            effect: 'Interne Schnittstelle für visuelle/akustische Daten.',
          },
          {
            id: 'imp_demo_2',
            name: 'Muskelstraffung',
            category: 'BIOWARE',
            grade: 'STANDARD',
            rating: 1,
            essenceCost: 0.2,
            effect: '+1 GES (im Attributwert bereits berücksichtigt).',
          },
        ],
      },
      matrix: {
        commlink: {
          name: 'Hermes Ikon (Beispiel)',
          os: 'Novatech Navi',
          system: 3,
          firewall: 3,
          response: 3,
          signal: 3,
        },
        programs: [
          { id: 'prg_demo_1', name: 'Analyse', rating: 3, type: 'UTILITY', active: true },
          { id: 'prg_demo_2', name: 'Schmöker', rating: 3, type: 'UTILITY', active: true },
          { id: 'prg_demo_3', name: 'Ausnutzen', rating: 3, type: 'HACKING', active: false },
        ],
        matrixDamage: 0,
        matrixDamageMax: 10,
        vrMode: 'AR',
        drones: [
          {
            id: 'drn_demo_1',
            name: 'Mikro-Aufklärer',
            sensor: 3,
            signal: 3,
            body: 1,
            status: 'Standby',
            active: true,
          },
        ],
      },
      spells: {
        meta: {
          tradition: 'Hermetisch',
          drainAttributes: 'WIL + LOG',
          drainPool: 8,
        },
        items: [],
      },
      summoning: {
        spirits: [],
      },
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
