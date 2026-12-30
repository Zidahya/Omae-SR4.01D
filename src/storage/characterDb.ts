import type { Character } from '../types/character'

const DB_NAME = 'omae_sr4_db'
const DB_VERSION = 1
const STORE_NAME = 'characters'
const FALLBACK_KEY = 'omae_sr4_characters_fallback'
const PREFS_KEY = 'omae_sr4_ui_prefs'

export interface CharacterSlotAssignment {
  slotA: string
  slotB: string
}

export interface UiPreferences {
  activeCharacterId?: string
  slotAId: string
  slotBId: string
  slotsByCharacter?: Record<string, CharacterSlotAssignment>
}

const DEFAULT_PREFS: UiPreferences = {
  slotAId: 'attributes',
  slotBId: 'skills',
  slotsByCharacter: {},
}

function normalizeCharacter(raw: Character): Character {
  return {
    ...raw,
    quickPools: Array.isArray(raw.quickPools) ? raw.quickPools : [],
  }
}

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'meta.id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB konnte nicht geöffnet werden.'))
  })
}

function readFallback(): Character[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Character[]) : []
  } catch {
    return []
  }
}

function writeFallback(characters: Character[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(characters))
  } catch {
    // Speicherlimit oder blockierter Zugriff – UI arbeitet im Arbeitsspeicher weiter.
  }
}

export async function loadAllCharacters(): Promise<{
  characters: Character[]
  backend: 'indexeddb' | 'localstorage'
}> {
  if (!isIndexedDbAvailable()) {
    return { characters: readFallback().map(normalizeCharacter), backend: 'localstorage' }
  }

  try {
    const db = await openDatabase()
    const characters = await new Promise<Character[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.getAll()
      request.onsuccess = () => resolve((request.result as Character[]) ?? [])
      request.onerror = () => reject(request.error ?? new Error('Fehler beim Lesen aus IndexedDB.'))
      tx.oncomplete = () => db.close()
    })
    return { characters: characters.map(normalizeCharacter), backend: 'indexeddb' }
  } catch {
    return { characters: readFallback().map(normalizeCharacter), backend: 'localstorage' }
  }
}

export async function saveCharacter(character: Character): Promise<'indexeddb' | 'localstorage'> {
  if (!isIndexedDbAvailable()) {
    const list = readFallback().filter((item) => item.meta.id !== character.meta.id)
    writeFallback([character, ...list])
    return 'localstorage'
  }

  try {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(character)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error ?? new Error('Fehler beim Speichern in IndexedDB.'))
      tx.oncomplete = () => db.close()
    })
    return 'indexeddb'
  } catch {
    const list = readFallback().filter((item) => item.meta.id !== character.meta.id)
    writeFallback([character, ...list])
    return 'localstorage'
  }
}

export async function deleteCharacter(characterId: string): Promise<void> {
  if (!isIndexedDbAvailable()) {
    writeFallback(readFallback().filter((item) => item.meta.id !== characterId))
    return
  }

  try {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.delete(characterId)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error ?? new Error('Fehler beim Löschen aus IndexedDB.'))
      tx.oncomplete = () => db.close()
    })
  } catch {
    writeFallback(readFallback().filter((item) => item.meta.id !== characterId))
  }
}

export function loadUiPreferences(): UiPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<UiPreferences>
    const slotsByCharacter: Record<string, CharacterSlotAssignment> = {}
    if (
      parsed.slotsByCharacter &&
      typeof parsed.slotsByCharacter === 'object' &&
      !Array.isArray(parsed.slotsByCharacter)
    ) {
      for (const [charId, value] of Object.entries(parsed.slotsByCharacter)) {
        if (
          value &&
          typeof value === 'object' &&
          typeof value.slotA === 'string' &&
          typeof value.slotB === 'string'
        ) {
          slotsByCharacter[charId] = { slotA: value.slotA, slotB: value.slotB }
        }
      }
    }
    return {
      activeCharacterId:
        typeof parsed.activeCharacterId === 'string' ? parsed.activeCharacterId : undefined,
      slotAId: typeof parsed.slotAId === 'string' ? parsed.slotAId : DEFAULT_PREFS.slotAId,
      slotBId: typeof parsed.slotBId === 'string' ? parsed.slotBId : DEFAULT_PREFS.slotBId,
      slotsByCharacter,
    }
  } catch {
    return DEFAULT_PREFS
  }
}

export function saveUiPreferences(prefs: UiPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Keine harte Fehlschlagbehandlung bei gesperrtem localStorage.
  }
}
