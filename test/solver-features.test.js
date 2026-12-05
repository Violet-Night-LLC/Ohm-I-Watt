import test from 'node:test'
import assert from 'node:assert/strict'
import { solveMathInput } from '../src/math.js'
import { classifyProblem, extractGivens } from '../src/problemClassifier.js'

test('net grammar accepts inline resistor values', () => {
  assert.equal(
    solveMathInput('Series/Parallel', 'net = R1=10 || R2=20, V = 12').answer,
    'R_eq = (20/3)·Ω',
  )
  assert.equal(
    solveMathInput('Series/Parallel', 'net = (R1=5 + R2=15) || R3=10, find Req').answer,
    'R_eq = (20/3)·Ω',
  )
})

test('net grammar accepts inline symbolic values', () => {
  assert.equal(
    solveMathInput('Series/Parallel', 'net = R1=2*R0 || (R2=R0 + R3=R0), P1 = P0, find P3').answer,
    'P3 = P0/2',
  )
  // external assignments still work unchanged
  assert.equal(
    solveMathInput('Series/Parallel', 'net = R1 || (R2 + R3), R1 = 2*R0, R2 = R0, R3 = R0, P1 = P0, find P3').answer,
    'P3 = P0/2',
  )
})

test('net validation reports structural problems before parsing', () => {
  assert.throws(
    () => solveMathInput('Series/Parallel', 'net = R1 || , R1 = 10'),
    /cannot end|operator/i,
  )
  assert.throws(
    () => solveMathInput('Series/Parallel', 'net = R1 || (R2 + R3, R1 = 10'),
    /[Uu]nbalanced|parenthesis/,
  )
  assert.throws(
    () => solveMathInput('Series/Parallel', 'net = R1 || || R2, R1 = 10, R2 = 10'),
    /[Cc]onsecutive|\|\|/,
  )
})

test('precision keyword controls decimal places and resets afterwards', () => {
  assert.equal(solveMathInput("Ohm's Law", 'V = 10, R = 3, precision = 2').answer, 'I = 3.33 A')
  assert.equal(solveMathInput("Ohm's Law", 'V = 10, R = 3, precision = 6').answer, 'I = 3.333333 A')
  assert.equal(solveMathInput("Ohm's Law", 'V = 10, R = 3, dp = 0').answer, 'I = 3 A')
  // default precision is restored for the next call
  assert.equal(solveMathInput("Ohm's Law", 'V = 10, R = 3').answer, 'I = 3.3333 A')
})

test('overdetermined input surfaces a warning step instead of silently picking', () => {
  const result = solveMathInput("Ohm's Law", 'V = 12, I = 2, R = 6')
  assert.match(result.steps[0], /only 2 are needed/i)
  assert.equal(result.answer, 'I = 2 A')
})

test('find targets work across every solver skill', () => {
  assert.equal(
    solveMathInput('Drift Velocity', 'n = 8.5e28, A = 1e-6, I = 5, find v_d').answer,
    'v_d = 3.68e-4 m/s',
  )
  assert.match(
    solveMathInput('Carrier Concentration', 'Nd = 1e16, ni = 1.5e10, find p').answer,
    /^p = 2\.3e\+4 cm/,
  )
  assert.match(
    solveMathInput('Diode Equation', 'I0 = 1e-12, V = 0.7, find I').answer,
    /^I = .+ A$/,
  )
  assert.equal(solveMathInput('BJT Gains', 'IC = 2000, IB = 20, find beta').answer, 'β = 100')
  assert.equal(
    solveMathInput('JFET/MOSFET', 'IDSS = 8, VP = -4, VGS = -1, find ID').answer,
    'I_D = 4.5 mA',
  )
  assert.equal(solveMathInput('Power', 'V = 12, I = 2, find P').answer, 'P = 24 W')
})

test('parser errors name the offending character and position', () => {
  assert.throws(
    () => solveMathInput("Ohm's Law", 'V = 12a, R = 6'),
    /Invalid character 'a'.*position/i,
  )
})

test('worked steps open with a contextual principle', () => {
  const ohm = solveMathInput("Ohm's Law", 'V = 12, R = 6, find I')
  assert.match(ohm.steps[0], /^Principle:/)
  const power = solveMathInput('Power', 'V = 12, I = 2, find P')
  assert.match(power.steps[0], /^Principle:/)
})

test('negative keywords disambiguate overlapping domains', () => {
  // "series" should not pull a diode problem toward Series/Parallel
  const diode = classifyProblem('A diode is connected in series with a resistor. Find the forward bias current at 0.7 V given saturation current 1e-12 A.')
  assert.equal(diode.best.mode, 'Diode Equation')
  const bjt = classifyProblem('A transistor has current gain beta 100 and base current 20 µA. Find the collector current.')
  assert.equal(bjt.best.mode, 'BJT Gains')
})

test('extractGivens normalizes compact unit forms', () => {
  const givens = extractGivens('a current of 2ma flows through 10kohm with 20µa leakage and 1.5meg pull-up')
  const values = givens.map((g) => `${g.sym}=${g.value}`)
  assert.ok(values.includes('I=0.002'))
  assert.ok(values.includes('R=10000'))
  assert.ok(values.some((v) => v.startsWith('I=') && Math.abs(parseFloat(v.slice(2)) - 2e-5) < 1e-9))
  assert.ok(values.includes('R=1500000'))
})

test('LaTeX steps keep escaped commands intact', () => {
  const result = solveMathInput('Carrier Concentration', 'Nd = 1e16, ni = 1.5e10, find p')
  const all = result.steps.join(' ')
  assert.match(all, /\\mathrm\{cm\}/)
  assert.doesNotMatch(all, /,mathrm/)
})
