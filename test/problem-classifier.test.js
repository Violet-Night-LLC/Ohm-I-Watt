import test from 'node:test'
import assert from 'node:assert/strict'
import { classifyProblem, extractGivens, suggestInput } from '../src/problemClassifier.js'

test('classifies an Ohm\'s law word problem and extracts givens', () => {
  const result = classifyProblem('A 12 V battery is connected across a resistor of 6 Ω. Find the current through it.')
  assert.equal(result.best.mode, "Ohm's Law")
  const syms = result.givens.map((g) => g.sym)
  assert.ok(syms.includes('V') && syms.includes('R'))
  assert.equal(result.suggestion.input, 'V = 12, R = 6')
})

test('series/parallel beats a bare Ohm mention', () => {
  const result = classifyProblem('Two resistors of 4 ohms and 6 ohms are connected in series across a 12 V supply. Find the equivalent resistance.')
  assert.equal(result.best.mode, 'Series/Parallel')
  assert.equal(result.suggestion.input, 'R1 = 4, R2 = 6')
})

test('classifies power/dissipation problems', () => {
  const result = classifyProblem('An electric bulb rated 60 W runs on a 240 V supply. How much power is dissipated as heat?')
  assert.equal(result.best.mode, 'Power')
  const p = result.givens.find((g) => g.sym === 'P')
  const v = result.givens.find((g) => g.sym === 'V')
  assert.equal(p.value, 60)
  assert.equal(v.value, 240)
})

test('classifies drift velocity problems', () => {
  const result = classifyProblem('A copper wire of cross-sectional area 1 mm² carries a current of 5 A. The number density of free electrons is 8.5 x 10^28 m^-3. Find the drift velocity.')
  assert.equal(result.best.mode, 'Drift Velocity')
  const n = result.givens.find((g) => g.sym === 'n')
  assert.equal(n.value, 8.5e28)
  assert.equal(result.suggestion.input, 'n = 8.5000e28, A = 1.0000e-6, I = 5')
})

test('classifies diode and transistor problems', () => {
  const diode = classifyProblem('A pn junction diode has a saturation current of 1e-12 A. Find the forward bias current at 0.7 V.')
  assert.equal(diode.best.mode, 'Diode Equation')
  const bjt = classifyProblem('A transistor has current gain beta of 100 with a base current of 20 µA. Find the collector current.')
  assert.equal(bjt.best.mode, 'BJT Gains')
  const ib = bjt.givens.find((g) => g.sym === 'I')
  assert.ok(ib.value < 1)
})

test('classifies doping / carrier concentration problems', () => {
  const result = classifyProblem('Silicon is doped with donor concentration Nd = 1e16 cm-3. Given ni = 1.5e10, find the hole concentration in this n-type sample.')
  assert.equal(result.best.mode, 'Carrier Concentration')
})

test('classifies FET problems', () => {
  const result = classifyProblem('A JFET has IDSS = 8 mA and pinch-off voltage VP = -4 V. Find the drain current at VGS = -1 V.')
  assert.equal(result.best.mode, 'JFET/MOSFET')
  assert.equal(result.suggestion.input, 'IDSS = 8, VP = -4, VGS = -1')
})

test('returns no match for unrelated text', () => {
  const result = classifyProblem('The quick brown fox jumps over the lazy dog.')
  assert.equal(result.best, null)
  assert.equal(result.confidence, 'none')
})

test('extractGivens normalizes units', () => {
  const givens = extractGivens('a current of 20 mA flows through a 2 kΩ resistor')
  const i = givens.find((g) => g.sym === 'I')
  const r = givens.find((g) => g.sym === 'R')
  assert.equal(i.value, 0.02)
  assert.equal(r.value, 2000)
})

test('suggestInput needs enough givens', () => {
  assert.equal(suggestInput("Ohm's Law", [{ sym: 'V', value: 12, raw: '12 V' }]), null)
  assert.equal(suggestInput('Drift Velocity', [{ sym: 'n', value: 1e28, raw: '' }]), null)
})
