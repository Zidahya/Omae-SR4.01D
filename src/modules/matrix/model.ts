import type { Character } from '../../types/character'

export type MatrixProgramType = 'UTILITY' | 'HACKING' | 'COMBAT' | 'OTHER'

export type MatrixVrMode = 'AR' | 'COLD_SIM' | 'HOT_SIM'

export interface MatrixCommlink {
  name: string
  os: string
  system: number
  firewall: number
  response: number
  signal: number
}

export interface MatrixProgramItem {
  id: string
  name: string
  rating: number
  type: MatrixProgramType
  active: boolean
}

export interface MatrixDroneItem {
  id: string
  name: string
  sensor: number
  signal: number
  body: number
  status: string
  active: boolean
}

export interface MatrixData {
  commlink: MatrixCommlink
  programs: MatrixProgramItem[]
  matrixDamage: number
  matrixDamageMax: number
  vrMode: MatrixVrMode
  drones: MatrixDroneItem[]
}

export const PROGRAM_TYPE_LABELS: Record<MatrixProgramType, string> = {
  UTILITY: 'Utility',
  HACKING: 'Hacking',
  COMBAT: 'Kampf',
  OTHER: 'Sonstiges',
}

export const VR_MODE_LABELS: Record<MatrixVrMode, string> = {
  AR: 'AR',
  COLD_SIM: 'Cold-Sim',
  HOT_SIM: 'Hot-Sim',
}

const VALID_PROGRAM_TYPES = new Set<string>(['UTILITY', 'HACKING', 'COMBAT', 'OTHER'])
const VALID_VR_MODES = new Set<string>(['AR', 'COLD_SIM', 'HOT_SIM'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asNonNegInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : fallback
}

export function createDefaultMatrixData(): MatrixData {
  return {
    commlink: {
      name: 'Standard-Kommlink',
      os: 'Standard-OS',
      system: 3,
      firewall: 3,
      response: 3,
      signal: 3,
    },
    programs: [],
    matrixDamage: 0,
    matrixDamageMax: 10,
    vrMode: 'AR',
    drones: [],
  }
}

function normalizeProgram(raw: unknown): MatrixProgramItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const type: MatrixProgramType =
    typeof raw.type === 'string' && VALID_PROGRAM_TYPES.has(raw.type)
      ? (raw.type as MatrixProgramType)
      : 'OTHER'
  return {
    id: raw.id,
    name: raw.name,
    rating: asNonNegInt(raw.rating, 1),
    type,
    active: raw.active === true,
  }
}

function normalizeDrone(raw: unknown): MatrixDroneItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  return {
    id: raw.id,
    name: raw.name,
    sensor: asNonNegInt(raw.sensor, 3),
    signal: asNonNegInt(raw.signal, 3),
    body: asNonNegInt(raw.body, 2),
    status: typeof raw.status === 'string' && raw.status.trim() ? raw.status.trim() : 'Bereit',
    active: raw.active === true,
  }
}

export function readStoredMatrixData(character: Character): MatrixData | null {
  const raw = character.modulesData?.matrix
  if (!isRecord(raw)) return null

  const defaults = createDefaultMatrixData()
  const rawLink = isRecord(raw.commlink) ? raw.commlink : {}
  const commlink: MatrixCommlink = {
    name:
      typeof rawLink.name === 'string' && rawLink.name.trim()
        ? rawLink.name
        : defaults.commlink.name,
    os:
      typeof rawLink.os === 'string' && rawLink.os.trim()
        ? rawLink.os
        : defaults.commlink.os,
    system: asNonNegInt(rawLink.system, defaults.commlink.system),
    firewall: asNonNegInt(rawLink.firewall, defaults.commlink.firewall),
    response: asNonNegInt(rawLink.response, defaults.commlink.response),
    signal: asNonNegInt(rawLink.signal, defaults.commlink.signal),
  }

  const programs = Array.isArray(raw.programs)
    ? raw.programs
        .map(normalizeProgram)
        .filter((item): item is MatrixProgramItem => item !== null)
    : []

  const drones = Array.isArray(raw.drones)
    ? raw.drones
        .map(normalizeDrone)
        .filter((item): item is MatrixDroneItem => item !== null)
    : []

  const vrMode: MatrixVrMode =
    typeof raw.vrMode === 'string' && VALID_VR_MODES.has(raw.vrMode)
      ? (raw.vrMode as MatrixVrMode)
      : 'AR'

  return {
    commlink,
    programs,
    matrixDamage: asNonNegInt(raw.matrixDamage, 0),
    matrixDamageMax: Math.max(1, asNonNegInt(raw.matrixDamageMax, 10)),
    vrMode,
    drones,
  }
}

export function getMatrixData(character: Character): MatrixData {
  return readStoredMatrixData(character) ?? createDefaultMatrixData()
}
