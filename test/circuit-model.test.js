import test from 'node:test'
import assert from 'node:assert/strict'
import { CIRCUIT_RANGES, DEFAULT_CIRCUIT, E_CHARGE, MATERIALS, WORD_TARGETS, formatSI, simulateCircuit, wordProblem } from '../src/circuitModel.js'

test('wire resistance follows R = ρL/A', () => {
  const sim = simulateCircuit({ ...DEFAULT_CIRCUIT, materialId: 'copper', length: 4, areaMm2: 2 })
  const expected = (1.7e-8 * 4) / (2e-6)
  assert.ok(Math.abs(sim.wireR - expected) < 1e-9)
})

test('doubling length doubles wire resistance; doubling area halves it', () => {
  const base = simulateCircuit({ ...DEFAULT_CIRCUIT, length: 2, areaMm2: 1 })
  const longer = simulateCircuit({ ...DEFAULT_CIRCUIT, length: 4, areaMm2: 1 })
  const wider = simulateCircuit({ ...DEFAULT_CIRCUIT, length: 2, areaMm2: 2 })
  assert.ok(Math.abs(longer.wireR - base.wireR * 2) < 1e-12)
  assert.ok(Math.abs(wider.wireR - base.wireR / 2) < 1e-12)
})

test('current obeys I = ε / (R_wire + R_load + r)', () => {
  const sim = simulateCircuit({ emf: 12, internalR: 2, loadR: 10, length: 0, areaMm2: 1, materialId: 'copper' })
  assert.ok(Math.abs(sim.current - 1) < 1e-9)
  assert.ok(Math.abs(sim.terminalV - 10) < 1e-9)
})

test('higher emf raises current; higher internal resistance sags terminal voltage', () => {
  const low = simulateCircuit({ ...DEFAULT_CIRCUIT, emf: 6 })
  const high = simulateCircuit({ ...DEFAULT_CIRCUIT, emf: 12 })
  assert.ok(high.current > low.current)

  const strong = simulateCircuit({ ...DEFAULT_CIRCUIT, internalR: 0.1 })
  const weak = simulateCircuit({ ...DEFAULT_CIRCUIT, internalR: 5 })
  assert.ok(strong.terminalV > weak.terminalV)
  assert.ok(weak.terminalV < DEFAULT_CIRCUIT.emf)
})

test('drift velocity falls as cross-section grows for a fixed material', () => {
  const thin = simulateCircuit({ ...DEFAULT_CIRCUIT, loadR: 0.5, length: 0.5, areaMm2: 1 })
  const thick = simulateCircuit({ ...DEFAULT_CIRCUIT, loadR: 0.5, length: 0.5, areaMm2: 4 })
  assert.ok(thin.driftV > thick.driftV)
  assert.ok(thin.driftV > 0)
})

test('electrons per second equals I/e and flow rate stays clamped', () => {
  const sim = simulateCircuit(DEFAULT_CIRCUIT)
  assert.ok(Math.abs(sim.electronsPerSec - sim.current / E_CHARGE) < sim.electronsPerSec * 1e-9)
  assert.ok(sim.flowRate >= 0.006 && sim.flowRate <= 0.45)

  const dead = simulateCircuit({ ...DEFAULT_CIRCUIT, emf: 0.5, loadR: 50, internalR: 5, materialId: 'nichrome', length: 10, areaMm2: 10 })
  assert.ok(dead.flowRate >= 0.006)

  const hot = simulateCircuit({ emf: 24, internalR: 0, loadR: 0.5, length: 0.1, areaMm2: 0.1, materialId: 'aluminium' })
  assert.ok(hot.flowRate <= 0.45)
})

test('slider ranges keep the simulation finite', () => {
  for (const [key, range] of Object.entries(CIRCUIT_RANGES)) {
    for (const value of [range.min, range.max]) {
      const sim = simulateCircuit({ ...DEFAULT_CIRCUIT, [key]: value })
      assert.ok(Number.isFinite(sim.current), `${key}=${value} produced non-finite current`)
      assert.ok(sim.totalR > 0, `${key}=${value} produced non-positive resistance`)
    }
  }
})

test('formatSI picks sensible units', () => {
  assert.equal(formatSI(0, 'm/s'), '0 m/s')
  assert.equal(formatSI(1500, 'm/s'), '1.50e+3 m/s')
  assert.equal(formatSI(2.5, 'A'), '2.5 A')
  assert.match(formatSI(0.05, 'm/s'), /50\.0 mm\/s/)
  assert.match(formatSI(0.0000001, 'm/s'), /e-7 m\/s/)
})

test('all materials have positive resistivity and carrier density', () => {
  for (const material of MATERIALS) {
    assert.ok(material.resistivity > 0)
    assert.ok(material.carrierDensity > 0)
  }
})

test('wordProblem returns a build for every target', () => {
  const sim = simulateCircuit(DEFAULT_CIRCUIT)
  for (const key of WORD_TARGETS) {
    const word = wordProblem(key, DEFAULT_CIRCUIT, sim)
    assert.ok(word.title.length > 0, `${key} missing title`)
    assert.ok(word.question.length > 0, `${key} missing question`)
    assert.ok(word.hint.length > 0, `${key} missing hint`)
    assert.ok(word.answerLatex.includes('='), `${key} missing worked answer`)
  }
})

test('wordProblem numbers track the circuit config', () => {
  const params = { ...DEFAULT_CIRCUIT, emf: 12, loadR: 40, internalR: 2, materialId: 'nichrome' }
  const sim = simulateCircuit(params)
  const word = wordProblem('current', params, sim)
  assert.ok(word.question.includes('12'), 'question should quote the emf')
  assert.ok(wordProblem('wireR', params, sim).question.includes('nichrome'), 'wire problem should name the material')
  const fallback = wordProblem('nonsense', params, sim)
  assert.equal(fallback.title, wordProblem('current', params, sim).title, 'unknown target should fall back to current')
})
