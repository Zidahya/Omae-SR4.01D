import { useEffect, useMemo, useState } from 'react'
import { Activity, Columns2, PanelRight } from 'lucide-react'
import type { Character, CurrencyType, LogEntry, ValidationOverride } from './types/character'
import type { ValidationIssue } from './types/validation'
import { getVisibleModules, getActivePresetId, type ThemePreset } from './modules'
import {
  getBadgeSeverity,
  getUnacknowledgedIssues,
  validateCharacter,
} from './validation/engine'
import {
  deleteCharacter,
  loadAllCharacters,
  loadUiPreferences,
  saveCharacter,
  saveUiPreferences,
  type CharacterSlotAssignment,
} from './storage/characterDb'
import {
  createDefaultCharacter,
  createDemoCharacter,
} from './storage/seedCharacter'
import {
  downloadCharacterJson,
  parseCharacterFromJson,
} from './storage/jsonTransfer'
import { createId } from './utils/format'
import { AppHeader } from './components/AppHeader'
import { VitalsPanel } from './components/VitalsPanel'
import { ModuleSlot } from './components/ModuleSlot'
import { ValidationDrawer } from './components/ValidationDrawer'
import { QuickTransactionModal } from './components/QuickTransactionModal'
import { ModeTransitionModal } from './components/ModeTransitionModal'

type MobileTab = 'vitals' | 'slotA' | 'slotB'

interface ToastNotice {
  type: 'ok' | 'error'
  text: string
}

export function App() {
  const [isLoading, setIsLoading] = useState(true)
  const [storageBackend, setStorageBackend] = useState<'indexeddb' | 'localstorage'>('indexeddb')
  const [characters, setCharacters] = useState<Character[]>([])
  const [activeCharacterId, setActiveCharacterId] = useState<string>('')
  const [slotAId, setSlotAId] = useState<string>('attributes')
  const [slotBId, setSlotBId] = useState<string>('skills')
  const [slotsByCharacter, setSlotsByCharacter] = useState<
    Record<string, CharacterSlotAssignment>
  >({})
  const [mobileTab, setMobileTab] = useState<MobileTab>('vitals')

  const [isValidationOpen, setIsValidationOpen] = useState(false)
  const [isQuickTxOpen, setIsQuickTxOpen] = useState(false)
  const [isModeModalOpen, setIsModeModalOpen] = useState(false)
  const [toast, setToast] = useState<ToastNotice | null>(null)

  // Erstinitialisierung: Persistierte Charaktere laden oder Demo-Runner anlegen
  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      const prefs = loadUiPreferences()
      const { characters: loaded, backend } = await loadAllCharacters()

      let nextCharacters = loaded
      if (nextCharacters.length === 0) {
        const demo = createDemoCharacter()
        await saveCharacter(demo)
        nextCharacters = [demo]
      }

      const activeId =
        nextCharacters.find((c) => c.meta.id === prefs.activeCharacterId)?.meta.id ??
        nextCharacters[0].meta.id
      const savedSlots = prefs.slotsByCharacter ?? {}
      const charSlots = savedSlots[activeId]

      if (!cancelled) {
        setStorageBackend(backend)
        setCharacters(nextCharacters)
        setActiveCharacterId(activeId)
        setSlotsByCharacter(savedSlots)
        setSlotAId(charSlots?.slotA ?? prefs.slotAId)
        setSlotBId(charSlots?.slotB ?? prefs.slotBId)
        setIsLoading(false)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  // UI-Präferenzen inkl. charakterbezogener Slot-Belegung lokal speichern
  useEffect(() => {
    if (isLoading || !activeCharacterId) return
    const nextSlotsByChar: Record<string, CharacterSlotAssignment> = {
      ...slotsByCharacter,
      [activeCharacterId]: { slotA: slotAId, slotB: slotBId },
    }
    saveUiPreferences({
      activeCharacterId,
      slotAId,
      slotBId,
      slotsByCharacter: nextSlotsByChar,
    })
  }, [isLoading, activeCharacterId, slotAId, slotBId, slotsByCharacter])

  // Toast automatisch nach einigen Sekunden ausblenden
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const activeCharacter = useMemo(
    () => characters.find((c) => c.meta.id === activeCharacterId) ?? characters[0],
    [characters, activeCharacterId],
  )

  const validationIssues = useMemo(
    () => (activeCharacter ? validateCharacter(activeCharacter) : []),
    [activeCharacter],
  )

  const visibleModules = useMemo(
    () => (activeCharacter ? getVisibleModules(activeCharacter) : []),
    [activeCharacter],
  )

  const activePresetId = useMemo(
    () => getActivePresetId(slotAId, slotBId),
    [slotAId, slotBId],
  )

  const openIssueCount = getUnacknowledgedIssues(validationIssues).length
  const badgeSeverity = getBadgeSeverity(validationIssues)

  function showToast(type: 'ok' | 'error', text: string) {
    setToast({ type, text })
  }

  function handleUpdateCharacter(updated: Character) {
    const stamped: Character = {
      ...updated,
      meta: {
        ...updated.meta,
        updatedAt: new Date().toISOString(),
      },
    }
    setCharacters((prev) =>
      prev.map((item) => (item.meta.id === stamped.meta.id ? stamped : item)),
    )
    void saveCharacter(stamped).then((backend) => setStorageBackend(backend))
  }

  function handleCreateCharacter() {
    const index = characters.length + 1
    const created = createDefaultCharacter(`Runner #${index}`)
    setCharacters((prev) => [created, ...prev])
    setActiveCharacterId(created.meta.id)
    void saveCharacter(created)
    showToast('ok', `Neuer Charakter „${created.meta.name}“ angelegt.`)
  }

  function handleDeleteCharacter(id: string) {
    if (characters.length <= 1) return
    const remaining = characters.filter((c) => c.meta.id !== id)
    setCharacters(remaining)
    setActiveCharacterId(remaining[0].meta.id)
    void deleteCharacter(id)
    showToast('ok', 'Charakter wurde lokal gelöscht.')
  }

  function handleExportJson() {
    if (!activeCharacter) return
    downloadCharacterJson(activeCharacter)
    showToast('ok', `JSON-Backup für „${activeCharacter.meta.name}“ exportiert.`)
  }

  async function handleImportFile(file: File) {
    try {
      const content = await file.text()
      const imported = parseCharacterFromJson(content)
      const exists = characters.some((c) => c.meta.id === imported.meta.id)
      const nextList = exists
        ? characters.map((c) => (c.meta.id === imported.meta.id ? imported : c))
        : [imported, ...characters]

      setCharacters(nextList)
      setActiveCharacterId(imported.meta.id)
      await saveCharacter(imported)
      showToast(
        'ok',
        exists
          ? `Charakter „${imported.meta.name}“ aus Backup aktualisiert.`
          : `Charakter „${imported.meta.name}“ importiert.`,
      )
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unbekannter Fehler beim JSON-Import.'
      showToast('error', `Import fehlgeschlagen: ${message}`)
    }
  }

  function handleAcceptAsHouseRule(issue: ValidationIssue, reason: string) {
    if (!activeCharacter) return
    const override: ValidationOverride = {
      id: createId('ovr'),
      ruleId: issue.ruleId,
      targetId: issue.targetId,
      reason,
      createdAt: new Date().toISOString(),
    }
    handleUpdateCharacter({
      ...activeCharacter,
      validationOverrides: [override, ...activeCharacter.validationOverrides],
    })
    showToast('ok', `Regel „${issue.ruleId}“ als Hausregel quittiert.`)
  }

  function handleQuickTransaction(payload: {
    currency: CurrencyType
    amount: number
    reason: string
    tag?: string
  }) {
    if (!activeCharacter) return
    const entry: LogEntry = {
      id: createId('log'),
      timestamp: new Date().toISOString(),
      currency: payload.currency,
      amount: payload.amount,
      reason: payload.reason,
      tag: payload.tag,
    }
    const nextVitals = { ...activeCharacter.vitals }
    if (payload.currency === 'KARMA') nextVitals.karma += payload.amount
    if (payload.currency === 'NUYEN') nextVitals.nuyen += payload.amount

    handleUpdateCharacter({
      ...activeCharacter,
      vitals: nextVitals,
      logbook: [entry, ...activeCharacter.logbook],
    })
    showToast('ok', `Buchung „${payload.reason}“ gespeichert.`)
  }

  function handleStartCareer() {
    if (!activeCharacter) return
    const now = new Date().toISOString()
    const milestone: LogEntry = {
      id: createId('log'),
      timestamp: now,
      currency: 'KARMA',
      amount: 0,
      reason: 'Übergang CREATION → CAREER (Snapshot)',
      tag: 'Meilenstein',
    }
    handleUpdateCharacter({
      ...activeCharacter,
      mode: 'CAREER',
      careerSnapshot: {
        transitionedAt: now,
        karmaAtStart: activeCharacter.vitals.karma,
        nuyenAtStart: activeCharacter.vitals.nuyen,
        edgeMaxAtStart: activeCharacter.vitals.edgeMax,
      },
      logbook: [milestone, ...activeCharacter.logbook],
    })
    showToast('ok', 'Karriere gestartet und Snapshot gespeichert.')
  }

  function handleReturnToCreation() {
    if (!activeCharacter) return
    handleUpdateCharacter({
      ...activeCharacter,
      mode: 'CREATION',
    })
    showToast('ok', 'Modus zurück auf CREATION gesetzt.')
  }

  function applySlotAssignment(nextA: string, nextB: string) {
    setSlotAId(nextA)
    setSlotBId(nextB)
    if (activeCharacterId) {
      setSlotsByCharacter((prev) => ({
        ...prev,
        [activeCharacterId]: { slotA: nextA, slotB: nextB },
      }))
    }
  }

  function handleSelectCharacter(id: string) {
    if (activeCharacterId) {
      setSlotsByCharacter((prev) => ({
        ...prev,
        [activeCharacterId]: { slotA: slotAId, slotB: slotBId },
      }))
    }
    setActiveCharacterId(id)
    const saved = slotsByCharacter[id]
    if (saved) {
      setSlotAId(saved.slotA)
      setSlotBId(saved.slotB)
    }
  }

  function handleSelectPreset(preset: ThemePreset) {
    applySlotAssignment(preset.slotA, preset.slotB)
    if (mobileTab === 'vitals') {
      setMobileTab('slotA')
    }
  }

  function handleSwapSlots() {
    applySlotAssignment(slotBId, slotAId)
  }

  if (isLoading || !activeCharacter) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-app-bg text-sm text-app-text-muted">
        Lade Omae SR4 Career Companion…
      </div>
    )
  }

  const slotAModuleTitle =
    visibleModules.find((m) => m.id === slotAId)?.title ?? visibleModules[0]?.title ?? 'Slot A'
  const slotBModuleTitle =
    visibleModules.find((m) => m.id === slotBId)?.title ?? visibleModules[0]?.title ?? 'Slot B'

  const mobileAmpelDot =
    badgeSeverity === 'VIOLATION'
      ? 'bg-status-error'
      : badgeSeverity === 'WARNING'
        ? 'bg-status-warn'
        : 'bg-status-ok'

  return (
    <div className="flex min-h-dvh flex-col bg-app-bg text-app-text">
      <AppHeader
        characters={characters}
        activeCharacter={activeCharacter}
        storageBackend={storageBackend}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        onSelectCharacter={handleSelectCharacter}
        onCreateCharacter={handleCreateCharacter}
        onDeleteCharacter={handleDeleteCharacter}
        onExportJson={handleExportJson}
        onImportFile={handleImportFile}
      />

      {/* Dezent platziertes Status-Banner für Import/Export/Aktionen */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-16 right-4 z-40 rounded border px-3 py-2 text-xs font-medium lg:bottom-4 ${
            toast.type === 'ok'
              ? 'border-status-ok/70 bg-status-ok-bg text-status-ok'
              : 'border-status-error/70 bg-status-error-bg text-status-error'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Adaptives Haupt-Layout: 3 Spalten >= 1024px, 1 Spalte + Bottom-Tabbar < 1024px */}
      <main className="mx-auto w-full max-w-[1800px] flex-1 px-3 pb-20 pt-3 sm:px-4 lg:pb-4">
        <div className="lg:grid lg:grid-cols-[350px_minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-4">
          {/* Spalte 1: Fixiertes Core-Vitalwerte-Panel */}
          <div className={mobileTab === 'vitals' ? 'block' : 'hidden lg:block'}>
            <VitalsPanel
              character={activeCharacter}
              validationIssues={validationIssues}
              onUpdateCharacter={handleUpdateCharacter}
              onOpenValidationDrawer={() => setIsValidationOpen(true)}
              onOpenQuickTransaction={() => setIsQuickTxOpen(true)}
              onOpenModeModal={() => setIsModeModalOpen(true)}
            />
          </div>

          {/* Spalte 2: Modul-Slot A */}
          <div className={mobileTab === 'slotA' ? 'block' : 'hidden lg:block'}>
            <ModuleSlot
              slotKey="A"
              selectedModuleId={slotAId}
              visibleModules={visibleModules}
              character={activeCharacter}
              onUpdateCharacter={handleUpdateCharacter}
              validationIssues={validationIssues}
              onSelectModule={(moduleId) => applySlotAssignment(moduleId, slotBId)}
              onSwapSlots={handleSwapSlots}
            />
          </div>

          {/* Spalte 3: Modul-Slot B */}
          <div className={mobileTab === 'slotB' ? 'block' : 'hidden lg:block'}>
            <ModuleSlot
              slotKey="B"
              selectedModuleId={slotBId}
              visibleModules={visibleModules}
              character={activeCharacter}
              onUpdateCharacter={handleUpdateCharacter}
              validationIssues={validationIssues}
              onSelectModule={(moduleId) => applySlotAssignment(slotAId, moduleId)}
              onSwapSlots={handleSwapSlots}
            />
          </div>
        </div>
      </main>

      {/* Smartphone Bottom-Tabbar (< 1024px) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-app-border bg-app-surface-muted lg:hidden"
      >
        <button
          id="mobile-tab-vitals"
          type="button"
          onClick={() => setMobileTab('vitals')}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${
            mobileTab === 'vitals'
              ? 'bg-app-accent-soft text-app-accent'
              : 'text-app-text-muted hover:text-app-text'
          }`}
        >
          <span className="relative">
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span
              className={`absolute -right-2 -top-1 h-2 w-2 rounded-full ${mobileAmpelDot}`}
              title={`${openIssueCount} offene Hinweise`}
            />
          </span>
          <span>Vitalwerte</span>
        </button>

        <button
          id="mobile-tab-slot-a"
          type="button"
          onClick={() => setMobileTab('slotA')}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium transition-colors ${
            mobileTab === 'slotA'
              ? 'bg-app-accent-soft text-app-accent'
              : 'text-app-text-muted hover:text-app-text'
          }`}
        >
          <Columns2 className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-full truncate">A: {slotAModuleTitle}</span>
        </button>

        <button
          id="mobile-tab-slot-b"
          type="button"
          onClick={() => setMobileTab('slotB')}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium transition-colors ${
            mobileTab === 'slotB'
              ? 'bg-app-accent-soft text-app-accent'
              : 'text-app-text-muted hover:text-app-text'
          }`}
        >
          <PanelRight className="h-4 w-4" aria-hidden="true" />
          <span className="max-w-full truncate">B: {slotBModuleTitle}</span>
        </button>
      </nav>

      {/* Dialoge */}
      <ValidationDrawer
        isOpen={isValidationOpen}
        issues={validationIssues}
        onClose={() => setIsValidationOpen(false)}
        onAcceptAsHouseRule={handleAcceptAsHouseRule}
      />

      <QuickTransactionModal
        isOpen={isQuickTxOpen}
        onClose={() => setIsQuickTxOpen(false)}
        onSubmitTransaction={handleQuickTransaction}
      />

      <ModeTransitionModal
        isOpen={isModeModalOpen}
        character={activeCharacter}
        onClose={() => setIsModeModalOpen(false)}
        onStartCareer={handleStartCareer}
        onReturnToCreation={handleReturnToCreation}
      />
    </div>
  )
}

export default App
