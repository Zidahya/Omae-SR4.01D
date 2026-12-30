import { useRef } from 'react'
import { Download, Plus, Trash2, Upload, WifiOff } from 'lucide-react'
import type { Character } from '../types/character'

interface AppHeaderProps {
  characters: Character[]
  activeCharacter: Character
  storageBackend: 'indexeddb' | 'localstorage'
  onSelectCharacter: (id: string) => void
  onCreateCharacter: () => void
  onDeleteCharacter: (id: string) => void
  onExportJson: () => void
  onImportFile: (file: File) => void
}

export function AppHeader({
  characters,
  activeCharacter,
  storageBackend,
  onSelectCharacter,
  onCreateCharacter,
  onDeleteCharacter,
  onExportJson,
  onImportFile,
}: AppHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) {
      onImportFile(file)
    }
    event.target.value = ''
  }

  function handleDeleteClick() {
    if (characters.length <= 1) return
    const confirmed = window.confirm(
      `Charakter „${activeCharacter.meta.name}“ wirklich dauerhaft aus dem lokalen Speicher löschen?`,
    )
    if (confirmed) {
      onDeleteCharacter(activeCharacter.meta.id)
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-app-border bg-app-surface-muted px-3 py-2 sm:px-4">
      <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2">
        {/* Marke & Offline-Speicher-Status */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-app-border bg-app-surface">
            <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
              <polygon
                points="16,4 27,10 27,22 16,28 5,22 5,10"
                fill="none"
                stroke="#4BCFFA"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="16" r="3" fill="#4BCFFA" />
            </svg>
          </div>
          <div className="leading-tight">
            <h1 className="text-sm font-semibold tracking-wide text-app-text sm:text-base">
              Omae · SR4 Career Companion
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-app-text-muted">
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              <span>
                Offline bereit · {storageBackend === 'indexeddb' ? 'IndexedDB' : 'LocalStorage'}
              </span>
            </div>
          </div>
        </div>

        {/* Charakter-Auswahl & Backup-Aktionen */}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="header-character-select" className="sr-only">
            Aktiven Charakter auswählen
          </label>
          <select
            id="header-character-select"
            value={activeCharacter.meta.id}
            onChange={(e) => onSelectCharacter(e.target.value)}
            className="max-w-[180px] rounded border border-app-border bg-app-bg px-2.5 py-1.5 text-xs font-medium text-app-text sm:max-w-[220px] sm:text-sm"
          >
            {characters.map((char) => (
              <option key={char.meta.id} value={char.meta.id}>
                {char.meta.name} ({char.mode})
              </option>
            ))}
          </select>

          <button
            id="header-new-character"
            type="button"
            onClick={onCreateCharacter}
            title="Neuen leeren Charakter anlegen"
            className="inline-flex min-h-9 items-center gap-1 rounded border border-app-border bg-app-surface px-2.5 py-1.5 text-xs font-medium text-app-text transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Neuer Runner</span>
          </button>

          {characters.length > 1 && (
            <button
              id="header-delete-character"
              type="button"
              onClick={handleDeleteClick}
              title="Aktiven Charakter löschen"
              aria-label="Aktiven Charakter löschen"
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded border border-app-border bg-app-surface p-1.5 text-app-text-muted transition-colors hover:border-status-error hover:text-status-error"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="h-5 w-px bg-app-border-subtle" aria-hidden="true" />

          <button
            id="header-json-export"
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-app-border bg-app-surface px-2.5 py-1.5 text-xs font-medium text-app-text transition-colors hover:border-app-accent hover:text-app-accent"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">JSON Export</span>
          </button>

          <button
            id="header-json-import"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded border border-app-accent bg-app-accent-soft px-2.5 py-1.5 text-xs font-medium text-app-accent transition-colors hover:bg-app-accent hover:text-app-accent-ink"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">JSON Import</span>
          </button>

          <input
            ref={fileInputRef}
            id="header-json-file-input"
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </header>
  )
}
