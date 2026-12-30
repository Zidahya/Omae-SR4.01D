/**
 * Berechnet den Wundmodifikator einer einzelnen Zustandsmonitor-Leiste:
 * Je 3 volle Schadenskästchen ergeben -1. Verhindert -0 in JavaScript.
 */
export function calculateTrackWoundModifier(damage: number): number {
  const safeDamage = Number.isFinite(damage) ? Math.max(0, Math.floor(damage)) : 0
  if (safeDamage < 3) return 0
  return -Math.floor(safeDamage / 3)
}

/**
 * Berechnet den kombinierten Wundmodifikator aus körperlichem und geistigem Schaden.
 */
export function calculateTotalWoundModifier(physicalDamage: number, stunDamage: number): number {
  const total =
    calculateTrackWoundModifier(physicalDamage) + calculateTrackWoundModifier(stunDamage)
  return total === 0 ? 0 : total
}

/**
 * Formatiert einen Wundmodifikator kompakt für die UI (z. B. "0", "-1", "-2").
 */
export function formatWoundModifier(modifier: number): string {
  return modifier === 0 ? '0' : String(modifier)
}
