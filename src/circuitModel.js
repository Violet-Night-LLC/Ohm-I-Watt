// Circuit Lab physics model — pure functions for testability.
// All SI units: volts, ohms, metres, m², m/s, amps, watts.

export const E_CHARGE = 1.602e-19

export const MATERIALS = [
  { id: 'copper', name: 'Copper', resistivity: 1.7e-8, carrierDensity: 8.5e28 },
  { id: 'aluminium', name: 'Aluminium', resistivity: 2.8e-8, carrierDensity: 6.0e28 },
  { id: 'nichrome', name: 'Nichrome', resistivity: 1.10e-6, carrierDensity: 9.0e28 },
  { id: 'constantan', name: 'Constantan', resistivity: 4.9e-7, carrierDensity: 8.9e28 },
]

export const DEFAULT_CIRCUIT = {
  emf: 12,              // battery emf, V
  internalR: 0.5,       // battery internal resistance, Ω
  loadR: 10,            // external load resistor, Ω
  length: 2,            // wire length, m
  areaMm2: 1,           // wire cross-sectional area, mm²
  materialId: 'copper',
}

export const CIRCUIT_RANGES = {
  emf: { min: 0.5, max: 24, step: 0.5, label: 'Battery emf (ε)', unit: 'V' },
  internalR: { min: 0, max: 5, step: 0.1, label: 'Internal resistance (r)', unit: 'Ω' },
  loadR: { min: 0.5, max: 50, step: 0.5, label: 'Load resistor (R)', unit: 'Ω' },
  length: { min: 0.1, max: 10, step: 0.1, label: 'Wire length (L)', unit: 'm' },
  areaMm2: { min: 0.1, max: 10, step: 0.1, label: 'Cross-section (A)', unit: 'mm²' },
}

export function simulateCircuit(params) {
  const material = MATERIALS.find((item) => item.id === params.materialId) || MATERIALS[0]
  const area = params.areaMm2 * 1e-6
  const wireR = (material.resistivity * params.length) / area
  const totalR = wireR + params.loadR + params.internalR
  const current = params.emf / totalR
  const terminalV = params.emf - current * params.internalR
  const driftV = current / (material.carrierDensity * E_CHARGE * area)
  const powerWire = current * current * wireR
  const powerLoad = current * current * params.loadR
  const powerTotal = params.emf * current
  const electronsPerSec = current / E_CHARGE
  // Visual rate: laps per second, mapped (heavily exaggerated) from real drift velocity.
  const flowRate = Math.min(0.45, Math.max(0.006, driftV * 900))
  return {
    material,
    wireR,
    totalR,
    current,
    terminalV,
    driftV,
    powerWire,
    powerLoad,
    powerTotal,
    electronsPerSec,
    flowRate,
    area,
  }
}

export function formatSI(value, unit, sig = 3) {
  if (!Number.isFinite(value)) return `— ${unit}`
  if (value === 0) return `0 ${unit}`
  const abs = Math.abs(value)
  if (abs >= 1000) return `${value.toExponential(2)} ${unit}`
  if (abs >= 1) return `${Number(value.toPrecision(sig))} ${unit}`
  if (abs >= 0.001) return `${(value * 1000).toPrecision(sig)} m${unit}`
  return `${value.toExponential(2)} ${unit}`
}
