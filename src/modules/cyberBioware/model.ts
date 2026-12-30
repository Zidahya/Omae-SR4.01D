import type { Character } from '../../types/character'

export type ImplantCategory = 'CYBERWARE' | 'BIOWARE'

export type ImplantGrade =
  | 'STANDARD'
  | 'ALPHA'
  | 'BETA'
  | 'DELTA'
  | 'GEBRAUCHT'
  | 'KULTIVIERT'

export interface ImplantItem {
  id: string
  name: string
  category: ImplantCategory
  grade: ImplantGrade
  rating?: number
  essenceCost: number
  effect: string
  book?: string
  page?: string
}

export interface CyberBiowareModuleData {
  items: ImplantItem[]
}

export interface EssenceSummary {
  maxEssence: number
  cyberRaw: number
  bioRaw: number
  cyberEffective: number
  bioEffective: number
  dominant: 'CYBERWARE' | 'BIOWARE' | 'EQUAL'
  effectiveLoss: number
  remainingEssence: number
}

export const IMPLANT_GRADE_LABELS: Record<ImplantGrade, string> = {
  STANDARD: 'Standard',
  ALPHA: 'Alpha',
  BETA: 'Beta',
  DELTA: 'Delta',
  GEBRAUCHT: 'Gebraucht',
  KULTIVIERT: 'Kultiviert',
}

const VALID_CATEGORIES = new Set<string>(['CYBERWARE', 'BIOWARE'])
const VALID_GRADES = new Set<string>([
  'STANDARD',
  'ALPHA',
  'BETA',
  'DELTA',
  'GEBRAUCHT',
  'KULTIVIERT',
])

const essence2Formatter = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function roundEssence(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return rounded === 0 ? 0 : rounded
}

export function formatEssence2(value: number): string {
  return essence2Formatter.format(roundEssence(value))
}

/**
 * SR4-Essenzregel: Nur der größere der beiden Gesamtwerte (Cyberware vs. Bioware)
 * zählt voll (100 %), der kleinere wird halbiert (50 %).
 */
export function calculateEssenceSummary(
  items: ImplantItem[],
  maxEssence = 6,
): EssenceSummary {
  let cyberSum = 0
  let bioSum = 0
  for (const item of items) {
    const cost = Number.isFinite(item.essenceCost) ? Math.max(0, item.essenceCost) : 0
    if (item.category === 'CYBERWARE') cyberSum += cost
    else bioSum += cost
  }

  const cyberRaw = roundEssence(cyberSum)
  const bioRaw = roundEssence(bioSum)

  let dominant: EssenceSummary['dominant']
  let cyberEffective: number
  let bioEffective: number

  if (cyberRaw > bioRaw) {
    dominant = 'CYBERWARE'
    cyberEffective = cyberRaw
    bioEffective = roundEssence(bioRaw * 0.5)
  } else if (bioRaw > cyberRaw) {
    dominant = 'BIOWARE'
    cyberEffective = roundEssence(cyberRaw * 0.5)
    bioEffective = bioRaw
  } else {
    dominant = 'EQUAL'
    cyberEffective = cyberRaw
    bioEffective = roundEssence(bioRaw * 0.5)
  }

  const effectiveLoss = roundEssence(cyberEffective + bioEffective)
  const remainingEssence = roundEssence(maxEssence - effectiveLoss)

  return {
    maxEssence,
    cyberRaw,
    bioRaw,
    cyberEffective,
    bioEffective,
    dominant,
    effectiveLoss,
    remainingEssence,
  }
}

function normalizeImplantItem(raw: unknown): ImplantItem | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') {
    return null
  }
  const category: ImplantCategory =
    typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category)
      ? (raw.category as ImplantCategory)
      : 'CYBERWARE'
  const grade: ImplantGrade =
    typeof raw.grade === 'string' && VALID_GRADES.has(raw.grade)
      ? (raw.grade as ImplantGrade)
      : 'STANDARD'
  const essenceCost =
    typeof raw.essenceCost === 'number' && Number.isFinite(raw.essenceCost)
      ? Math.max(0, roundEssence(raw.essenceCost))
      : 0
  const rating =
    typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? Math.max(0, Math.floor(raw.rating))
      : undefined

  return {
    id: raw.id,
    name: raw.name,
    category,
    grade,
    ...(rating !== undefined ? { rating } : {}),
    essenceCost,
    effect: typeof raw.effect === 'string' ? raw.effect : '',
    ...(typeof raw.book === 'string' && raw.book.trim() ? { book: raw.book.trim() } : {}),
    ...(typeof raw.page === 'string' && raw.page.trim() ? { page: raw.page.trim() } : {}),
  }
}

export function readStoredCyberBiowareData(
  character: Character,
): CyberBiowareModuleData | null {
  const raw = character.modulesData?.cyberBioware
  if (Array.isArray(raw)) {
    const items = raw
      .map(normalizeImplantItem)
      .filter((item): item is ImplantItem => item !== null)
    return { items }
  }
  if (isRecord(raw) && Array.isArray(raw.items)) {
    const items = raw.items
      .map(normalizeImplantItem)
      .filter((item): item is ImplantItem => item !== null)
    return { items }
  }
  return null
}

export function getCyberBiowareData(character: Character): CyberBiowareModuleData {
  return readStoredCyberBiowareData(character) ?? { items: [] }
}
