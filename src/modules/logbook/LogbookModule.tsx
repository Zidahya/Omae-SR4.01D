import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Plus, Search, Trash2 } from 'lucide-react'
import type { CurrencyType, LogEntry, SourceReference } from '../../types/character'
import type { SheetModuleProps } from '../registry'
import { createId, formatDateTime, formatNuyen, formatSignedAmount } from '../../utils/format'

type FilterOption = 'ALL' | CurrencyType

const CURRENCY_BADGE: Record<CurrencyType, string> = {
  KARMA: 'border-app-accent/60 text-app-accent bg-app-accent-soft/60',
  NUYEN: 'border-status-ok/60 text-status-ok bg-status-ok-bg/70',
  BP: 'border-status-warn/60 text-status-warn bg-status-warn-bg/70',
}

/**
 * Starter-Modul `logbook`: Verwaltet die chronologische Karma-/Nuyen-/BP-Historie.
 * Optional kann eine Buchung direkt mit den Vitalwerten verrechnet werden.
 */
export function LogbookModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const [filter, setFilter] = useState<FilterOption>('ALL')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)

  const [currency, setCurrency] = useState<CurrencyType>('NUYEN')
  const [direction, setDirection] = useState<'IN' | 'OUT'>('OUT')
  const [amountInput, setAmountInput] = useState('500')
  const [reason, setReason] = useState('')
  const [tag, setTag] = useState('')
  const [book, setBook] = useState('')
  const [page, setPage] = useState('')
  const [applyToVitals, setApplyToVitals] = useState(true)

  const totals = useMemo(() => {
    let karma = 0
    let nuyen = 0
    let bp = 0
    for (const entry of character.logbook) {
      if (entry.currency === 'KARMA') karma += entry.amount
      else if (entry.currency === 'NUYEN') nuyen += entry.amount
      else bp += entry.amount
    }
    return { karma, nuyen, bp }
  }, [character.logbook])

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...character.logbook]
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
      .filter((entry) => {
        if (filter !== 'ALL' && entry.currency !== filter) return false
        if (!query) return true
        return (
          entry.reason.toLowerCase().includes(query) ||
          (entry.tag?.toLowerCase().includes(query) ?? false) ||
          (entry.sourceRef?.book?.toLowerCase().includes(query) ?? false)
        )
      })
  }, [character.logbook, filter, search])

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const rawAmount = Math.abs(Number(amountInput))
    if (!Number.isFinite(rawAmount) || rawAmount === 0) return

    const signedAmount = direction === 'IN' ? rawAmount : -rawAmount
    const trimmedBook = book.trim()
    const trimmedPage = page.trim()
    const sourceRef: SourceReference | undefined =
      trimmedBook || trimmedPage
        ? { book: trimmedBook || undefined, page: trimmedPage || undefined }
        : undefined

    const newEntry: LogEntry = {
      id: createId('log'),
      timestamp: new Date().toISOString(),
      currency,
      amount: signedAmount,
      reason: reason.trim() || 'Manuelle Buchung',
      tag: tag.trim() || undefined,
      sourceRef,
    }

    const nextVitals = { ...character.vitals }
    if (applyToVitals) {
      if (currency === 'KARMA') nextVitals.karma += signedAmount
      if (currency === 'NUYEN') nextVitals.nuyen += signedAmount
    }

    onUpdateCharacter({
      ...character,
      vitals: nextVitals,
      logbook: [newEntry, ...character.logbook],
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })

    setReason('')
    setTag('')
    setBook('')
    setPage('')
    setShowForm(false)
  }

  function handleDeleteEntry(entryId: string) {
    onUpdateCharacter({
      ...character,
      logbook: character.logbook.filter((entry) => entry.id !== entryId),
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Kompakte Bilanz-Leiste */}
      <div className="grid grid-cols-3 gap-2">
        <div className="wireframe-inset px-2.5 py-2">
          <div className="text-[11px] uppercase tracking-wider text-app-text-muted">
            Log Karma
          </div>
          <div className="tabular-nums text-sm font-semibold text-app-text">
            {totals.karma > 0 ? `+${totals.karma}` : totals.karma}
          </div>
        </div>
        <div className="wireframe-inset px-2.5 py-2">
          <div className="text-[11px] uppercase tracking-wider text-app-text-muted">
            Log Nuyen
          </div>
          <div className="tabular-nums text-sm font-semibold text-app-text">
            {totals.nuyen > 0 ? `+${formatNuyen(totals.nuyen)}` : formatNuyen(totals.nuyen)}
          </div>
        </div>
        <div className="wireframe-inset px-2.5 py-2">
          <div className="text-[11px] uppercase tracking-wider text-app-text-muted">
            Log BP
          </div>
          <div className="tabular-nums text-sm font-semibold text-app-text">
            {totals.bp > 0 ? `+${totals.bp}` : totals.bp}
          </div>
        </div>
      </div>

      {/* Filter & Schnellbuchung */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Währungsfilter">
          {(['ALL', 'KARMA', 'NUYEN', 'BP'] as const).map((item) => {
            const active = filter === item
            return (
              <button
                key={item}
                id={`logbook-filter-${item.toLowerCase()}`}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-app-accent bg-app-accent-soft text-app-accent'
                    : 'border-app-border-subtle bg-app-surface-muted text-app-text-muted hover:border-app-border hover:text-app-text'
                }`}
              >
                {item === 'ALL' ? 'Alle' : item}
              </button>
            )
          })}
        </div>

        <button
          id="logbook-toggle-form"
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded border border-app-accent bg-app-accent px-2.5 py-1 text-xs font-semibold text-app-accent-ink transition-opacity hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {showForm ? 'Abbrechen' : 'Neue Buchung'}
        </button>
      </div>

      {/* Inline-Buchungsformular */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="wireframe-inset flex flex-col gap-2.5 p-3"
          aria-label="Neue Logbuch-Buchung anlegen"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Währung
              <select
                id="logbook-form-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
              >
                <option value="NUYEN">Nuyen (¥)</option>
                <option value="KARMA">Karma</option>
                <option value="BP">BP</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Art
              <select
                id="logbook-form-direction"
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'IN' | 'OUT')}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
              >
                <option value="IN">+ Einnahme</option>
                <option value="OUT">- Ausgabe</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Betrag
              <input
                id="logbook-form-amount"
                type="number"
                min={1}
                step={1}
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Begründung
              <input
                id="logbook-form-reason"
                type="text"
                placeholder="z. B. Run-Auszahlung, Ausrüstung"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Tag (optional)
              <input
                id="logbook-form-tag"
                type="text"
                placeholder="z. B. Run, Lebensstil, Training"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Buch (optional)
              <input
                id="logbook-form-book"
                type="text"
                placeholder="z. B. GRW"
                value={book}
                onChange={(e) => setBook(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-app-text-muted">
              Seite (optional)
              <input
                id="logbook-form-page"
                type="text"
                placeholder="z. B. 312"
                value={page}
                onChange={(e) => setPage(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1.5 text-sm text-app-text placeholder:text-app-text-muted/60"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-app-text-muted">
              <input
                id="logbook-form-apply-vitals"
                type="checkbox"
                checked={applyToVitals}
                onChange={(e) => setApplyToVitals(e.target.checked)}
                disabled={currency === 'BP'}
                className="h-4 w-4 accent-app-accent"
              />
              <span>
                Vitalwerte-Konto direkt verrechnen
                {currency === 'BP' ? ' (bei BP nicht zutreffend)' : ''}
              </span>
            </label>

            <button
              id="logbook-form-submit"
              type="submit"
              className="rounded border border-app-accent bg-app-accent px-3 py-1.5 text-xs font-semibold text-app-accent-ink transition-opacity hover:opacity-90"
            >
              Buchung speichern
            </button>
          </div>
        </form>
      )}

      {/* Suche */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-app-text-muted"
          aria-hidden="true"
        />
        <input
          id="logbook-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buchungen durchsuchen (Grund, Tag, Buch)…"
          className="w-full rounded border border-app-border-subtle bg-app-surface-muted py-1.5 pl-8 pr-3 text-sm text-app-text placeholder:text-app-text-muted/60 focus:border-app-accent"
        />
      </div>

      {/* Transaktionsliste */}
      {filteredEntries.length === 0 ? (
        <div className="wireframe-inset px-3 py-6 text-center text-sm text-app-text-muted">
          Keine Einträge für diesen Filter vorhanden.
        </div>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Transaktions-Historie">
          {filteredEntries.map((entry) => {
            const isPositive = entry.amount >= 0
            return (
              <li
                key={entry.id}
                className="wireframe-inset flex items-start justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border ${
                      isPositive
                        ? 'border-status-ok/50 bg-status-ok-bg/70 text-status-ok'
                        : 'border-status-error/50 bg-status-error-bg/70 text-status-error'
                    }`}
                  >
                    {isPositive ? (
                      <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="break-words text-sm font-medium text-app-text">
                      {entry.reason}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-app-text-muted">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-medium ${CURRENCY_BADGE[entry.currency]}`}
                      >
                        {entry.currency}
                      </span>
                      {entry.tag && (
                        <span className="rounded border border-app-border-subtle px-1.5 py-0.5">
                          #{entry.tag}
                        </span>
                      )}
                      {(entry.sourceRef?.book || entry.sourceRef?.page) && (
                        <span className="rounded border border-app-border-subtle px-1.5 py-0.5">
                          {[entry.sourceRef.book, entry.sourceRef.page ? `S. ${entry.sourceRef.page}` : '']
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      )}
                      <span>{formatDateTime(entry.timestamp)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`tabular-nums text-sm font-semibold ${
                      isPositive ? 'text-status-ok' : 'text-app-text'
                    }`}
                  >
                    {formatSignedAmount(entry.currency, entry.amount)}
                  </span>
                  <button
                    id={`logbook-delete-${entry.id}`}
                    type="button"
                    onClick={() => handleDeleteEntry(entry.id)}
                    aria-label={`Buchung „${entry.reason}“ löschen`}
                    title="Aus Historie entfernen (Vitalwerte bleiben unverändert)"
                    className="rounded p-1 text-app-text-muted transition-colors hover:bg-app-surface-hover hover:text-status-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
