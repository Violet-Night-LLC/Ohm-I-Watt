// Pure semiconductor-physics helpers for the Chip Lab "Physics" tab.
// Rates are illustrative scalings (real carrier generation ∝ exp(-Eg/kT))
// normalised into a visually meaningful range — the UI says so openly.

export const SEMI_MATERIALS = [
  { id: 'ge', name: 'Germanium', bandGapEv: 0.7 },
  { id: 'si', name: 'Silicon', bandGapEv: 1.1 },
  { id: 'sio2', name: 'Silica (insulator)', bandGapEv: 5.0 },
]

export const PHYS_RANGES = {
  tempK: { min: 200, max: 600, step: 10, label: 'Temperature', unit: 'K' },
  biasV: { min: -5, max: 0.8, step: 0.05, label: 'Applied bias', unit: 'V' },
}

export const PHYS_DEFAULTS = { materialId: 'si', tempK: 300, biasV: 0 }

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))

// Illustrative thermal generation rate in hops/second for the animation.
// Monotone increasing in T, decreasing in Eg — matches exp(-Eg/kT) trends.
export function thermalHopRate(bandGapEv, tempK) {
  const rate = Math.exp(-(bandGapEv - 0.5) * 4 + (tempK - 300) / 60)
  return clamp(rate, 0.01, 14)
}

// Si diode model: built-in ~0.7 V, forward knee ~0.55 V.
export function depletionState(biasV) {
  const v = clamp(biasV, -5, 0.8)
  const widthFrac = clamp(Math.sqrt((0.7 - v) / (0.7 + 5)), 0.12, 1)
  const mode = v > 0.55 ? 'forward' : v > -0.2 ? 'equilibrium' : 'reverse'
  const flowFrac = v > 0.55 ? clamp((v - 0.55) / 0.25, 0, 1) : 0
  return { widthFrac, mode, flowFrac }
}

export function semiMaterial(id) {
  return SEMI_MATERIALS.find((m) => m.id === id) || SEMI_MATERIALS[1]
}
