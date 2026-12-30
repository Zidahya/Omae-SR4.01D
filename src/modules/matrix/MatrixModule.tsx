import { useMemo, useState } from 'react'
import { Check, Edit3, Minus, Plus, Power, Trash2, X } from 'lucide-react'
import type { SheetModuleProps } from '../registry'
import { createId } from '../../utils/format'
import {
  calculateTrackWoundModifier,
  formatWoundModifier,
} from '../../utils/vitals'
import {
  PROGRAM_TYPE_LABELS,
  VR_MODE_LABELS,
  getMatrixData,
  type MatrixData,
  type MatrixDroneItem,
  type MatrixProgramItem,
  type MatrixProgramType,
  type MatrixVrMode,
} from './model'

type CommlinkStatKey = 'system' | 'firewall' | 'response' | 'signal'

const COMMLINK_STATS: ReadonlyArray<{ key: CommlinkStatKey; label: string }> = [
  { key: 'system', label: 'SYSTEM' },
  { key: 'firewall', label: 'FIREWALL' },
  { key: 'response', label: 'PROZESSOR' },
  { key: 'signal', label: 'SIGNAL' },
] as const

const PROGRAM_BADGE: Record<MatrixProgramType, string> = {
  UTILITY: 'border-app-border-subtle bg-app-bg text-app-text-muted',
  HACKING: 'border-app-accent/60 bg-app-accent-soft text-app-accent',
  COMBAT: 'border-status-error/60 bg-status-error-bg text-status-error',
  OTHER: 'border-status-warn/60 bg-status-warn-bg text-status-warn',
}

const VR_MODES: readonly MatrixVrMode[] = ['AR', 'COLD_SIM', 'HOT_SIM'] as const

/**
 * Modul `matrix` (Bereich Maschine):
 * - Kommlink-Kopf (4 editierbare Wert-Karten: SYSTEM, FIREWALL, PROZESSOR, SIGNAL)
 * - Schneller VR-Status-Umschalter (AR / Cold-Sim / Hot-Sim)
 * - Matrix-Zustandsmonitor (anklickbare Kästchenreihe)
 * - Aktive Programme mit Toggle & + Programm
 * - Drohnen-Karten mit Status & Active-Toggle
 */
export function MatrixModule({ character, onUpdateCharacter }: SheetModuleProps) {
  const data = useMemo(() => getMatrixData(character), [character])

  const [editingLink, setEditingLink] = useState(false)
  const [linkName, setLinkName] = useState(data.commlink.name)
  const [linkOs, setLinkOs] = useState(data.commlink.os)

  const [showProgForm, setShowProgForm] = useState(false)
  const [progName, setProgName] = useState('')
  const [progRating, setProgRating] = useState('3')
  const [progType, setProgType] = useState<MatrixProgramType>('UTILITY')

  const [showDroneForm, setShowDroneForm] = useState(false)
  const [droneName, setDroneName] = useState('')
  const [droneSensor, setDroneSensor] = useState('3')
  const [droneSignal, setDroneSignal] = useState('3')
  const [droneBody, setDroneBody] = useState('2')
  const [droneStatus, setDroneStatus] = useState('Bereit')

  function commitMatrix(next: MatrixData) {
    onUpdateCharacter({
      ...character,
      modulesData: {
        ...character.modulesData,
        matrix: next,
      },
      meta: {
        ...character.meta,
        updatedAt: new Date().toISOString(),
      },
    })
  }

  function updateCommlinkStat(key: CommlinkStatKey, nextValue: number) {
    const safe = Math.max(0, Math.min(12, Math.floor(nextValue)))
    commitMatrix({
      ...data,
      commlink: {
        ...data.commlink,
        [key]: safe,
      },
    })
  }

  function saveCommlinkMeta(event: React.FormEvent) {
    event.preventDefault()
    commitMatrix({
      ...data,
      commlink: {
        ...data.commlink,
        name: linkName.trim() || 'Kommlink',
        os: linkOs.trim() || 'OS',
      },
    })
    setEditingLink(false)
  }

  function handleAddProgram(event: React.FormEvent) {
    event.preventDefault()
    if (!progName.trim()) return
    const parsed = Number(progRating)
    const item: MatrixProgramItem = {
      id: createId('prg'),
      name: progName.trim(),
      rating: Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 1,
      type: progType,
      active: true,
    }
    commitMatrix({ ...data, programs: [...data.programs, item] })
    setProgName('')
    setProgRating('3')
    setShowProgForm(false)
  }

  function handleAddDrone(event: React.FormEvent) {
    event.preventDefault()
    if (!droneName.trim()) return
    const toInt = (val: string, fallback: number) => {
      const n = Number(val)
      return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback
    }
    const drone: MatrixDroneItem = {
      id: createId('drn'),
      name: droneName.trim(),
      sensor: toInt(droneSensor, 3),
      signal: toInt(droneSignal, 3),
      body: toInt(droneBody, 2),
      status: droneStatus.trim() || 'Bereit',
      active: true,
    }
    commitMatrix({ ...data, drones: [...data.drones, drone] })
    setDroneName('')
    setDroneStatus('Bereit')
    setShowDroneForm(false)
  }

  const activeProgramsCount = data.programs.filter((p) => p.active).length
  const activeDronesCount = data.drones.filter((d) => d.active).length
  const matrixMod = calculateTrackWoundModifier(data.matrixDamage)
  const boxes = Array.from({ length: Math.max(1, data.matrixDamageMax) }, (_, idx) => idx + 1)

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Kommlink-Kopf & VR-Modus */}
      <section className="flex flex-col gap-2.5" aria-labelledby="matrix-commlink-heading">
        <div className="wireframe-inset flex flex-col gap-2 p-2.5">
          {!editingLink ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3
                  id="matrix-commlink-heading"
                  className="truncate text-sm font-semibold text-app-text"
                >
                  {data.commlink.name}
                </h3>
                <div className="text-[11px] text-app-text-muted">OS: {data.commlink.os}</div>
              </div>
              <button
                id="matrix-commlink-edit"
                type="button"
                onClick={() => {
                  setLinkName(data.commlink.name)
                  setLinkOs(data.commlink.os)
                  setEditingLink(true)
                }}
                aria-label="Kommlink umbenennen"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text-muted hover:border-app-accent hover:text-app-accent"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <form onSubmit={saveCommlinkMeta} className="flex flex-wrap items-center gap-2">
              <input
                id="matrix-commlink-name-input"
                type="text"
                value={linkName}
                onChange={(e) => setLinkName(e.target.value)}
                placeholder="Kommlink-Name"
                className="min-w-0 flex-1 rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              />
              <input
                id="matrix-commlink-os-input"
                type="text"
                value={linkOs}
                onChange={(e) => setLinkOs(e.target.value)}
                placeholder="OS"
                className="w-28 rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              />
              <button
                id="matrix-commlink-save"
                type="submit"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-accent bg-app-accent text-app-accent-ink"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setEditingLink(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle text-app-text-muted"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </form>
          )}

          {/* Schneller VR-Status-Umschalter */}
          <div
            role="group"
            aria-label="VR-Modus"
            className="grid grid-cols-3 gap-1 rounded border border-app-border-subtle bg-app-bg p-0.5"
          >
            {VR_MODES.map((mode) => {
              const active = data.vrMode === mode
              const activeTone =
                mode === 'HOT_SIM'
                  ? 'bg-status-warn text-[#13171B]'
                  : 'bg-app-accent text-app-accent-ink'
              return (
                <button
                  key={mode}
                  id={`matrix-vr-${mode.toLowerCase()}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => commitMatrix({ ...data, vrMode: mode })}
                  className={`rounded px-2 py-1 text-xs transition-colors ${
                    active
                      ? `font-semibold ${activeTone}`
                      : 'font-medium text-app-text-muted hover:bg-app-surface hover:text-app-text'
                  }`}
                >
                  {VR_MODE_LABELS[mode]}
                </button>
              )
            })}
          </div>
        </div>

        {/* 4 kompakte editierbare Wert-Karten */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COMMLINK_STATS.map(({ key, label }) => {
            const value = data.commlink[key]
            return (
              <div key={key} className="wireframe-inset flex flex-col gap-1.5 p-2">
                <div className="text-center text-[10px] font-semibold tracking-wider text-app-text-muted">
                  {label}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    id={`matrix-stat-dec-${key}`}
                    type="button"
                    onClick={() => updateCommlinkStat(key, value - 1)}
                    aria-label={`${label} verringern`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    id={`matrix-stat-input-${key}`}
                    type="number"
                    min={0}
                    max={12}
                    value={value}
                    aria-label={label}
                    onChange={(e) => {
                      const parsed = Number(e.target.value)
                      if (Number.isFinite(parsed)) updateCommlinkStat(key, parsed)
                    }}
                    className="tabular-nums min-w-0 flex-1 rounded border border-app-border-subtle bg-app-bg py-1 text-center text-sm font-semibold text-app-text [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    id={`matrix-stat-inc-${key}`}
                    type="button"
                    onClick={() => updateCommlinkStat(key, value + 1)}
                    aria-label={`${label} erhöhen`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 2. Matrix-Zustandsmonitor */}
      <section className="wireframe-inset flex flex-col gap-2 p-2.5" aria-labelledby="matrix-damage-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="matrix-damage-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Matrix-Zustandsmonitor
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <span
              id="matrix-damage-mod"
              className={`tabular-nums rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                matrixMod < 0
                  ? 'border-status-warn bg-status-warn-bg text-status-warn'
                  : 'border-app-border-subtle bg-app-bg text-app-text-muted'
              }`}
            >
              Mod: {formatWoundModifier(matrixMod)}
            </span>
            <span id="matrix-damage-count" className="tabular-nums font-semibold text-app-text">
              {data.matrixDamage} / {data.matrixDamageMax}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {boxes.map((num) => {
            const filled = num <= data.matrixDamage
            return (
              <button
                key={num}
                id={`matrix-box-${num}`}
                type="button"
                aria-pressed={filled}
                aria-label={`Matrix-Schaden Kästchen ${num}`}
                onClick={() =>
                  commitMatrix({
                    ...data,
                    matrixDamage: data.matrixDamage === num ? num - 1 : num,
                  })
                }
                className={`tabular-nums flex h-8 items-center justify-center rounded border text-xs transition-colors ${
                  filled
                    ? 'border-app-accent bg-app-accent font-semibold text-app-accent-ink'
                    : 'border-app-border bg-app-bg text-app-text-muted hover:border-app-accent'
                }`}
              >
                {num % 3 === 0 ? -(num / 3) : filled ? '×' : ''}
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-app-text-muted">
          <label className="flex items-center gap-1.5">
            Max.
            <input
              id="matrix-damage-max"
              type="number"
              min={3}
              max={20}
              value={data.matrixDamageMax}
              onChange={(e) => {
                const n = Number(e.target.value)
                if (Number.isFinite(n)) {
                  commitMatrix({
                    ...data,
                    matrixDamageMax: Math.max(3, Math.min(20, Math.floor(n))),
                  })
                }
              }}
              className="tabular-nums w-12 rounded border border-app-border-subtle bg-app-bg px-1 py-0.5 text-center text-[11px] text-app-text"
            />
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                commitMatrix({ ...data, matrixDamage: Math.max(0, data.matrixDamage - 1) })
              }
              aria-label="Matrix-Schaden verringern"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Minus className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => commitMatrix({ ...data, matrixDamage: data.matrixDamage + 1 })}
              aria-label="Matrix-Schaden erhöhen"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-app-border-subtle bg-app-surface text-app-text hover:border-app-accent"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
            </button>
            <button
              id="matrix-damage-reset"
              type="button"
              onClick={() => commitMatrix({ ...data, matrixDamage: 0 })}
              className="rounded border border-app-border-subtle bg-app-bg px-2 py-1 text-[10px] hover:border-app-accent hover:text-app-text"
            >
              0
            </button>
          </div>
        </div>
      </section>

      {/* 3. Aktive Programme */}
      <section className="flex flex-col gap-2 border-t border-app-border-subtle pt-3" aria-labelledby="matrix-programs-heading">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="matrix-programs-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Programme ({activeProgramsCount} aktiv / {data.programs.length})
          </h3>
          <button
            id="matrix-toggle-program-form"
            type="button"
            onClick={() => setShowProgForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent-soft px-2 py-1 text-xs font-medium text-app-accent hover:bg-app-accent hover:text-app-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showProgForm ? 'Abbrechen' : 'Programm'}
          </button>
        </div>

        {showProgForm && (
          <form
            id="matrix-program-form"
            onSubmit={handleAddProgram}
            className="wireframe-inset grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-4"
          >
            <input
              id="matrix-prog-name"
              type="text"
              required
              placeholder="Programmname"
              value={progName}
              onChange={(e) => setProgName(e.target.value)}
              className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text sm:col-span-2"
            />
            <input
              id="matrix-prog-rating"
              type="number"
              min={0}
              max={12}
              required
              aria-label="Stufe"
              value={progRating}
              onChange={(e) => setProgRating(e.target.value)}
              className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
            />
            <select
              id="matrix-prog-type"
              value={progType}
              onChange={(e) => setProgType(e.target.value as MatrixProgramType)}
              className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
            >
              <option value="UTILITY">Utility</option>
              <option value="HACKING">Hacking</option>
              <option value="COMBAT">Kampf</option>
              <option value="OTHER">Sonstiges</option>
            </select>
            <div className="flex justify-end sm:col-span-4">
              <button
                id="matrix-prog-submit"
                type="submit"
                className="rounded border border-app-accent bg-app-accent px-3 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
              >
                Speichern
              </button>
            </div>
          </form>
        )}

        {data.programs.length === 0 ? (
          <div className="wireframe-inset px-3 py-3 text-xs text-app-text-muted">
            Noch keine Programme angelegt.
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {data.programs.map((prog) => (
              <li
                key={prog.id}
                id={`matrix-prog-row-${prog.id}`}
                className={`wireframe-inset flex items-center justify-between gap-2 px-2.5 py-2 ${
                  prog.active ? 'border-app-accent/60' : 'opacity-75'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    id={`matrix-prog-toggle-${prog.id}`}
                    type="button"
                    aria-pressed={prog.active}
                    aria-label={`${prog.name} ${prog.active ? 'deaktivieren' : 'aktivieren'}`}
                    onClick={() =>
                      commitMatrix({
                        ...data,
                        programs: data.programs.map((p) =>
                          p.id === prog.id ? { ...p, active: !p.active } : p,
                        ),
                      })
                    }
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border transition-colors ${
                      prog.active
                        ? 'border-app-accent bg-app-accent text-app-accent-ink'
                        : 'border-app-border-subtle bg-app-bg text-app-text-muted hover:text-app-text'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="truncate text-sm font-medium text-app-text">
                    {prog.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${PROGRAM_BADGE[prog.type]}`}
                  >
                    {PROGRAM_TYPE_LABELS[prog.type]}
                  </span>
                  <span className="tabular-nums rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-xs font-semibold text-app-text">
                    St. {prog.rating}
                  </span>
                  <button
                    id={`matrix-prog-delete-${prog.id}`}
                    type="button"
                    onClick={() =>
                      commitMatrix({
                        ...data,
                        programs: data.programs.filter((p) => p.id !== prog.id),
                      })
                    }
                    aria-label={`Programm „${prog.name}“ löschen`}
                    className="rounded p-1 text-app-text-muted hover:bg-app-surface-hover hover:text-status-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Drohnen */}
      <section className="flex flex-col gap-2 border-t border-app-border-subtle pt-3" aria-labelledby="matrix-drones-heading">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="matrix-drones-heading"
            className="text-xs font-semibold uppercase tracking-wider text-app-text-muted"
          >
            Drohnen ({activeDronesCount} aktiv / {data.drones.length})
          </h3>
          <button
            id="matrix-toggle-drone-form"
            type="button"
            onClick={() => setShowDroneForm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded border border-app-accent bg-app-accent-soft px-2 py-1 text-xs font-medium text-app-accent hover:bg-app-accent hover:text-app-accent-ink"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showDroneForm ? 'Abbrechen' : 'Drohne'}
          </button>
        </div>

        {showDroneForm && (
          <form
            id="matrix-drone-form"
            onSubmit={handleAddDrone}
            className="wireframe-inset flex flex-col gap-2 p-2.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                id="matrix-drone-name"
                type="text"
                required
                placeholder="Drohnenname"
                value={droneName}
                onChange={(e) => setDroneName(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              />
              <input
                id="matrix-drone-status"
                type="text"
                placeholder="Status (z. B. Bereit, Standby)"
                value={droneStatus}
                onChange={(e) => setDroneStatus(e.target.value)}
                className="rounded border border-app-border bg-app-bg px-2 py-1 text-xs text-app-text"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-0.5 text-[10px] text-app-text-muted">
                Sensor
                <input
                  id="matrix-drone-sensor"
                  type="number"
                  min={0}
                  value={droneSensor}
                  onChange={(e) => setDroneSensor(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-app-text-muted">
                Signal
                <input
                  id="matrix-drone-signal"
                  type="number"
                  min={0}
                  value={droneSignal}
                  onChange={(e) => setDroneSignal(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
                />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-app-text-muted">
                Rumpf
                <input
                  id="matrix-drone-body"
                  type="number"
                  min={0}
                  value={droneBody}
                  onChange={(e) => setDroneBody(e.target.value)}
                  className="tabular-nums rounded border border-app-border bg-app-bg px-2 py-1 text-center text-xs text-app-text"
                />
              </label>
            </div>
            <div className="flex justify-end">
              <button
                id="matrix-drone-submit"
                type="submit"
                className="rounded border border-app-accent bg-app-accent px-3 py-1 text-xs font-semibold text-app-accent-ink hover:opacity-90"
              >
                Speichern
              </button>
            </div>
          </form>
        )}

        {data.drones.length === 0 ? (
          <div className="wireframe-inset px-3 py-3 text-xs text-app-text-muted">
            Noch keine Drohnen eingetragen.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {data.drones.map((drone) => (
              <div
                key={drone.id}
                id={`matrix-drone-card-${drone.id}`}
                className={`wireframe-inset flex flex-col gap-2 p-2.5 ${
                  drone.active ? 'border-app-accent/60' : 'opacity-75'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      id={`matrix-drone-toggle-${drone.id}`}
                      type="button"
                      aria-pressed={drone.active}
                      aria-label={`${drone.name} umschalten`}
                      onClick={() =>
                        commitMatrix({
                          ...data,
                          drones: data.drones.map((d) =>
                            d.id === drone.id ? { ...d, active: !d.active } : d,
                          ),
                        })
                      }
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border ${
                        drone.active
                          ? 'border-app-accent bg-app-accent text-app-accent-ink'
                          : 'border-app-border-subtle bg-app-bg text-app-text-muted'
                      }`}
                    >
                      <Power className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <span className="truncate text-sm font-medium text-app-text">
                      {drone.name}
                    </span>
                  </div>
                  <button
                    id={`matrix-drone-delete-${drone.id}`}
                    type="button"
                    onClick={() =>
                      commitMatrix({
                        ...data,
                        drones: data.drones.filter((d) => d.id !== drone.id),
                      })
                    }
                    aria-label={`Drohne „${drone.name}“ löschen`}
                    className="rounded p-1 text-app-text-muted hover:text-status-error"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                  <div className="tabular-nums flex items-center gap-1.5 text-app-text-muted">
                    <span>S {drone.sensor}</span>
                    <span>·</span>
                    <span>Sig {drone.signal}</span>
                    <span>·</span>
                    <span>R {drone.body}</span>
                  </div>
                  <span className="rounded border border-app-border-subtle bg-app-bg px-1.5 py-0.5 text-app-text">
                    {drone.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
