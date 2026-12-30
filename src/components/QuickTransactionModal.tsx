import { useState } from 'react'
import { X } from 'lucide-react'
import type { CurrencyType } from '../types/character'

interface QuickTransactionModalProps {
  isOpen: boolean
  initialCurrency?: CurrencyType
  onClose: () => void
  onSubmitTransaction: (payload: {
    currency: CurrencyType
    amount: number
    reason: string
    tag?: string
  }) => void
}

/**
 * Schnell-Dialog für Karma-/Nuyen-/BP-Buchungen direkt aus dem Vitalwerte-Panel.
 * Erlaubt ausdrücklich negative Kontostände für Soft-Validation-Tests.
 */
export function QuickTransactionModal({
  isOpen,
  initialCurrency = 'NUYEN',
  onClose,
  onSubmitTransaction,
}: QuickTransactionModalProps) {
  const [currency, setCurrency] = useState<CurrencyType>(initialCurrency)
  const [direction, setDirection] = useState<'IN' | 'OUT'>('OUT')
  const [amountInput, setAmountInput] = useState('500')
  const [reason, setReason] = useState('')
  const [tag, setTag] = useState('')

  if (!isOpen) return null

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const rawAmount = Math.abs(Number(amountInput))
    if (!Number.isFinite(rawAmount) || rawAmount === 0) return

    const signedAmount = direction === 'IN' ? rawAmount : -rawAmount
    onSubmitTransaction({
      currency,
      amount: signedAmount,
      reason: reason.trim() || 'Schnellbuchung',
      tag: tag.trim() || undefined,
    })

    setReason('')
    setTag('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tx-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="wireframe-card w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between border-b border-app-border bg-app-surface-muted px-4 py-3">
          <h2 id="quick-tx-title" className="text-base font-semibold text-app-text">
            Schnelle Transaktion buchen
          </h2>
          <button
            id="quick-tx-close"
            type="button"
            onClick={onClose}
            aria-label="Dialog schließen"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-app-border-subtle text-app-text-muted hover:border-app-accent hover:text-app-text"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 p-4">
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Währung
              <select
                id="quick-tx-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                className="rounded border border-app-border bg-app-bg px-2.5 py-2 text-sm text-app-text"
              >
                <option value="NUYEN">Nuyen (¥)</option>
                <option value="KARMA">Karma</option>
                <option value="BP">BP</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Richtung
              <select
                id="quick-tx-direction"
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'IN' | 'OUT')}
                className="rounded border border-app-border bg-app-bg px-2.5 py-2 text-sm text-app-text"
              >
                <option value="IN">+ Einnahme</option>
                <option value="OUT">- Ausgabe</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-app-text-muted">
            Betrag
            <input
              id="quick-tx-amount"
              type="number"
              min={1}
              step={1}
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="tabular-nums rounded border border-app-border bg-app-bg px-2.5 py-2 text-sm text-app-text"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-app-text-muted">
            Begründung
            <input
              id="quick-tx-reason"
              type="text"
              placeholder="z. B. Run-Belohnung, Miete, Karma-Vorschuss"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2.5 py-2 text-sm text-app-text placeholder:text-app-text-muted/60"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs text-app-text-muted">
            Tag (optional)
            <input
              id="quick-tx-tag"
              type="text"
              placeholder="z. B. Run, Training, Lebensstil"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2.5 py-2 text-sm text-app-text placeholder:text-app-text-muted/60"
            />
          </label>

          <p className="text-[11px] text-app-text-muted">
            Hinweis: Negative Kontostände bleiben erlaubt und lösen lediglich einen Hinweis in der
            Ampel-Validierung aus.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button
              id="quick-tx-cancel"
              type="button"
              onClick={onClose}
              className="rounded border border-app-border px-3 py-1.5 text-xs font-medium text-app-text-muted hover:text-app-text"
            >
              Abbrechen
            </button>
            <button
              id="quick-tx-submit"
              type="submit"
              className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink hover:opacity-90"
            >
              Verbuchen
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
