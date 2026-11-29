// Electronics bench helpers — pure functions for testability.
// Volts, ohms, amps, watts; currents in mA where labelled.

export const E12_SERIES = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]

export const LED_PRESETS = [
  { id: 'red', name: 'Red', forwardVoltage: 1.9 },
  { id: 'yellow', name: 'Yellow', forwardVoltage: 2.0 },
  { id: 'green', name: 'Green', forwardVoltage: 2.2 },
  { id: 'blue', name: 'Blue', forwardVoltage: 3.2 },
  { id: 'white', name: 'White', forwardVoltage: 3.3 },
]

export const RESISTOR_RATINGS = [0.125, 0.25, 0.5, 1, 2, 5]

// Nearest E12 value to `ohms`; mode 'up' guarantees R >= ohms (keeps current at or below target).
export function nearestE12(ohms, mode = 'round') {
  if (!Number.isFinite(ohms) || ohms <= 0) return null
  const decade = Math.floor(Math.log10(ohms))
  const scale = 10 ** decade
  const meetsTarget = (candidate) => candidate >= ohms * (1 - 1e-9)
  let best = null
  for (const factor of [0.1, 1, 10]) {
    for (const base of E12_SERIES) {
      const candidate = base * scale * factor
      if (mode === 'up' ? !meetsTarget(candidate) : best !== null && Math.abs(candidate - ohms) >= Math.abs(best - ohms)) continue
      if (mode === 'up' && best !== null && candidate >= best) continue
      best = candidate
    }
  }
  if (!best && mode === 'up') best = E12_SERIES[E12_SERIES.length - 1] * scale * 10
  return best === null ? null : Number(best.toPrecision(6))
}

export function voltageDivider({ vin, r1, r2 }) {
  const total = Number(r1) + Number(r2)
  if (!Number.isFinite(total) || total <= 0) throw new Error('R1 + R2 must be greater than zero.')
  const v = Number(vin)
  if (!Number.isFinite(v)) throw new Error('Supply voltage must be a number.')
  const current = v / total
  return {
    vout: v * Number(r2) / total,
    current,
    powerR1: current * current * Number(r1),
    powerR2: current * current * Number(r2),
    totalR: total,
  }
}

export function ledResistor({ supply, forwardVoltage, currentMa }) {
  const vs = Number(supply)
  const vf = Number(forwardVoltage)
  const iMa = Number(currentMa)
  if (!Number.isFinite(vs) || !Number.isFinite(iMa) || iMa <= 0) throw new Error('Supply voltage and current must be numbers (current above 0).')
  if (!Number.isFinite(vf) || vf <= 0) throw new Error('LED forward voltage must be above 0.')
  if (vs <= vf) throw new Error(`Supply (${vs} V) must exceed the LED forward voltage (${vf} V).`)
  const requiredR = (vs - vf) / (iMa / 1000)
  const standardR = nearestE12(requiredR, 'up')
  const actualI = (vs - vf) / standardR
  const power = actualI * actualI * standardR
  const rating = RESISTOR_RATINGS.find((watt) => power <= watt * 0.6) ?? RESISTOR_RATINGS[RESISTOR_RATINGS.length - 1]
  return { requiredR, standardR, actualCurrentMa: actualI * 1000, resistorPower: power, rating }
}
