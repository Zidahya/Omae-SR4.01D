import type { ComponentType } from 'react'
import {
  Activity,
  BookOpen,
  Cpu,
  Crosshair,
  FileText,
  Flame,
  ListChecks,
  Puzzle,
  Scale,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Users,
  Wallet,
} from 'lucide-react'

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  Activity,
  BookOpen,
  Cpu,
  Crosshair,
  FileText,
  Flame,
  ListChecks,
  Puzzle,
  Scale,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Users,
  Wallet,
}

interface ModuleIconProps {
  name: string
  className?: string
}

/**
 * Übersetzt den String-Icon-Namen aus `SheetModuleDefinition.icon`
 * typsicher auf Lucide-Icons.
 */
export function ModuleIcon({ name, className = 'h-4 w-4' }: ModuleIconProps) {
  const Icon = ICON_MAP[name] ?? Puzzle
  return <Icon className={className} aria-hidden="true" />
}
