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

function nf(value, digits = 3) {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs !== 0 && (abs >= 1000 || abs < 0.01)) return value.toExponential(2)
  return String(Number(value.toPrecision(digits)))
}

function sciLatex(value, digits = 2) {
  if (!Number.isFinite(value) || value === 0) return '0'
  const [mantissa, exponent] = value.toExponential(digits).split('e')
  return `${Number(mantissa)}\\times 10^{${Number(exponent)}}`
}

export const WORD_TARGETS = ['wireR', 'current', 'terminalV', 'driftV', 'powerLoad', 'electronsPerSec']

// Builds a story problem (and its live answer) from the current circuit config.
export function wordProblem(target, params, sim) {
  const material = sim.material.name.toLowerCase()
  const I = nf(sim.current)
  const builds = {
    wireR: {
      title: 'Find the wire resistance',
      question: `A ${nf(params.length)} m run of ${material} wire has a cross-sectional area of ${nf(params.areaMm2)} mm². What is the resistance of this piece of wire?`,
      hint: `Use R = ρL/A with ρ = ${sim.material.resistivity.toExponential(1)} Ω·m — and convert mm² to m² first.`,
      answerLatex: `R=\\frac{\\rho L}{A}=\\frac{${sim.material.resistivity.toExponential(1)}\\times ${nf(params.length)}}{${sciLatex(sim.area)}}\\approx ${nf(sim.wireR)}\\ \\Omega`,
    },
    current: {
      title: 'Find the current',
      question: `A ${nf(params.emf)} V battery of internal resistance ${nf(params.internalR)} Ω drives a ${nf(params.loadR)} Ω load through wire of resistance ${nf(sim.wireR)} Ω. What steady current flows in the circuit?`,
      hint: 'Add every resistance in series — wire, load, and internal — then apply I = ε/R_total.',
      answerLatex: `I=\\frac{\\varepsilon}{R_{wire}+R+r}=\\frac{${nf(params.emf)}}{${nf(sim.totalR)}}\\approx ${nf(sim.current)}\\ \\mathrm{A}`,
    },
    terminalV: {
      title: 'Find the terminal voltage',
      question: `The same ${nf(params.emf)} V battery has internal resistance ${nf(params.internalR)} Ω and delivers ${I} A. What voltage appears across its terminals?`,
      hint: 'Terminal voltage sags below emf by the drop across internal resistance: V = ε − Ir.',
      answerLatex: `V_t=\\varepsilon-Ir=${nf(params.emf)}-${nf(sim.current)}\\times ${nf(params.internalR)}\\approx ${nf(sim.terminalV)}\\ \\mathrm{V}`,
    },
    driftV: {
      title: 'Find the drift velocity',
      question: `The ${material} wire carries ${I} A and has ${sim.material.carrierDensity.toExponential(1)} free electrons per cubic metre, with cross-section ${nf(params.areaMm2)} mm². What is the electron drift velocity?`,
      hint: 'Use I = nAev_d — the slow answer surprises most people.',
      answerLatex: `v_d=\\frac{I}{nAe}\\approx ${sciLatex(sim.driftV)}\\ \\mathrm{m/s}`,
    },
    powerLoad: {
      title: 'Find the power in the load',
      question: `A current of ${I} A flows through the ${nf(params.loadR)} Ω load resistor. How much power is dissipated in the load?`,
      hint: 'P = I²R is the cleanest form once the current is known.',
      answerLatex: `P=I^{2}R=\\left(${nf(sim.current)}\\right)^{2}\\times ${nf(params.loadR)}\\approx ${nf(sim.powerLoad)}\\ \\mathrm{W}`,
    },
    electronsPerSec: {
      title: 'Find the electron rate',
      question: `The circuit carries ${I} A. How many electrons pass a given cross-section of the wire each second?`,
      hint: 'Current is charge per second: divide by the elementary charge e.',
      answerLatex: `\\frac{N_e}{t}=\\frac{I}{e}\\approx ${sciLatex(sim.electronsPerSec)}\\ \\mathrm{s^{-1}}`,
    },
  }
  return builds[WORD_TARGETS.includes(target) ? target : 'current']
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
