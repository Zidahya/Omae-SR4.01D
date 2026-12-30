import type { CurrencyType } from '../types/character'

const nuyenFormatter = new Intl.NumberFormat('de-DE', {
  maximumFractionDigits: 0,
})

const dateTimeFormatter = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatNuyen(value: number): string {
  return `${nuyenFormatter.format(value)} ¥`
}

export function formatSignedAmount(currency: CurrencyType, amount: number): string {
  const prefix = amount > 0 ? '+' : ''
  if (currency === 'NUYEN') {
    return `${prefix}${nuyenFormatter.format(amount)} ¥`
  }
  if (currency === 'KARMA') {
    return `${prefix}${amount} Karma`
  }
  return `${prefix}${amount} BP`
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return dateTimeFormatter.format(date)
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}
