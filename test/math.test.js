import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppliedProblem, createProblem, solveMathInput } from '../src/math.js'

const SKILLS = [
  "Ohm's Law",
  'Power',
  'Series/Parallel',
  'Mixed Circuits',
  'Drift Velocity',
  'Carrier Concentration',
  'Diode Equation',
  'BJT Gains',
  'JFET/MOSFET',
]

test('generated problems have one selectable answer and worked steps', () => {
  for (const skill of SKILLS) {
    for (let level = 1; level <= 5; level += 1) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const problem = createProblem(skill, level)

        assert.equal(problem.skill, skill)
        assert.equal(problem.options.length, 4)
        assert.equal(new Set(problem.options).size, 4)
        assert.ok(problem.options.includes(problem.answer))
        assert.ok(problem.steps.length >= 3)
        assert.ok(problem.steps.every((step) => step.length > 0))
      }
    }
  }
})

test('mixed circuit problems carry a physically verifiable branch answer', () => {
  for (let level = 1; level <= 5; level += 1) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const problem = createProblem('Mixed Circuits', level)
      assert.ok(problem.diagram?.tree, 'mixed problems render a circuit diagram')
      assert.ok(problem.diagram.emf, 'the supply voltage shows on the diagram')

      const values = {}
      for (const part of problem.expression.split(',')) {
        const match = part.trim().match(/^(R\d+|V) = ([\d.]+)/)
        if (match) values[match[1]] = parseFloat(match[2])
      }
      const leaves = []
      const collect = (node) => (node.kind === 'resistor' ? leaves.push(node) : node.children.forEach(collect))
      collect(problem.diagram.tree)
      const numbers = new Map(leaves.map((leaf, index) => [leaf, values[`R${index + 1}`]]))
      const evalN = (node) => {
        if (node.kind === 'resistor') return numbers.get(node)
        const kids = node.children.map(evalN)
        return node.kind === 'series' ? kids.reduce((sum, r) => sum + r, 0) : 1 / kids.reduce((sum, r) => sum + 1 / r, 0)
      }
      const leafV = new Map()
      const leafI = new Map()
      const distribute = (node, v) => {
        if (node.kind === 'resistor') { leafV.set(node, v); leafI.set(node, v / numbers.get(node)); return }
        if (node.kind === 'parallel') { node.children.forEach((child) => distribute(child, v)); return }
        const total = evalN(node)
        node.children.forEach((child) => distribute(child, v * evalN(child) / total))
      }
      distribute(problem.diagram.tree, values.V)

      const leaf = leaves[parseInt(problem.prompt.match(/R(\d+)/)[1], 10) - 1]
      const expected = problem.prompt.includes('current')
        ? leafI.get(leaf)
        : problem.prompt.includes('potential difference')
          ? leafV.get(leaf)
          : leafI.get(leaf) ** 2 * numbers.get(leaf)
      const reported = parseFloat(problem.answer)
      assert.ok(Math.abs(reported - expected) <= Math.max(0.01, expected * 0.01), `${problem.prompt} → ${problem.answer}, expected ≈ ${expected}`)
    }
  }
})

test('the local solver returns accurate physics answers with worked steps', () => {
  assert.equal(solveMathInput("Ohm's Law", 'V = 12, R = 6').answer, 'I = 2 A')
  assert.equal(solveMathInput("Ohm's Law", 'I = 2, R = 6').answer, 'V = 12 V')
  assert.equal(solveMathInput("Ohm's Law", 'V = 12, I = 2').answer, 'R = 6 Ω')
  assert.equal(solveMathInput('Power', 'V = 12, I = 2').answer, 'P = 24 W')
  assert.equal(solveMathInput('Power', 'I = 2, R = 6').answer, 'P = 24 W')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 20').answer, 'R_eq = 6.6667 Ω (parallel)')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 20, R3 = 30').answer, 'R_eq = 60 Ω (series)')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 20, series').answer, 'R_eq = 30 Ω (series)')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 20, parallel, V = 12').answer, 'R_eq = 6.6667 Ω (parallel), I = 1.8 A')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 2*R1, series, V = 9').answer, 'R_eq = 30 Ω (series), I = 0.3 A')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 4, R2 = 6, R3 = R1 + R2, parallel, I = 2').answer, 'R_eq = 1.9355 Ω (parallel), V = 3.871 V')
  assert.equal(solveMathInput('Series/Parallel', 'R1 = 10, R2 = 20, R3 = 30, parallel, V = 6').answer, 'R_eq = 5.4545 Ω (parallel), I = 1.1 A')
  assert.equal(solveMathInput('Series/Parallel', 'net = R1 || (R2 + R3), R1 = 2*R0, R2 = R0, R3 = R0, P1 = P0, find P3').answer, 'P3 = P0/2')
  assert.equal(solveMathInput('Series/Parallel', 'net = (R1 + R2) || R3, R1 = 5, R2 = 10, R3 = 15, V = 12, find I3').answer, 'I3 = (4/5)·A')
  assert.equal(solveMathInput('Series/Parallel', 'net = R1 || (R2 + R3), R1 = 2*R0, R2 = R0, R3 = R0, V = V0, find P2').answer, 'P2 = (1/4)·V0^2/R0')
  assert.equal(solveMathInput('Drift Velocity', 'n = 8.5e28, A = 1e-6, I = 5').answer, 'v_d = 3.68e-4 m/s')
  assert.equal(solveMathInput('BJT Gains', 'beta = 100, IB = 20').answer, 'I_C = 2000 μA')
  assert.equal(solveMathInput('BJT Gains', 'IC = 2000, IB = 20').answer, 'β = 100')
  assert.equal(solveMathInput('BJT Gains', 'alpha = 0.99').answer, 'β = 99')
  assert.equal(solveMathInput('JFET/MOSFET', 'IDSS = 8, VP = -4, VGS = -1').answer, 'I_D = 4.5 mA')
  assert.match(solveMathInput('Diode Equation', 'I0 = 1e-12, V = 0.7, n = 1').answer, /^I = .+ A$/)
  assert.match(
    solveMathInput('Carrier Concentration', 'Nd = 1e16, ni = 1.5e10').answer,
    /^n = 1\.0e\+16 cm.+p = 2\.3e\+4 cm/,
  )
  assert.throws(() => solveMathInput("Ohm's Law", 'not physics'), /Try a format like/)
})

test('solver results always include the skill name and worked steps', () => {
  const examples = {
    "Ohm's Law": 'V = 12, R = 6',
    'Power': 'V = 12, I = 2',
    'Series/Parallel': 'R1 = 10, R2 = 20',
    'Drift Velocity': 'n = 8.5e28, A = 1e-6, I = 5',
    'Carrier Concentration': 'Nd = 1e16, ni = 1.5e10',
    'Diode Equation': 'I0 = 1e-12, V = 0.7',
    'BJT Gains': 'beta = 100, IB = 20',
    'JFET/MOSFET': 'IDSS = 8, VP = -4, VGS = -1',
  }
  for (const [mode, example] of Object.entries(examples)) {
    const result = solveMathInput(mode, example)
    assert.equal(result.skill, mode)
    assert.ok(result.answer.length > 0)
    assert.ok(result.steps.length >= 3)
  }
})

test('applied physics problems are contextual, selectable, and stepped', () => {
  for (const field of ['Circuit Analysis', 'Semiconductor Devices', 'Electronic Design']) {
    for (let level = 1; level <= 5; level += 1) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const problem = createAppliedProblem(field, level)

        assert.equal(problem.skill, 'Applied Physics')
        assert.equal(problem.field, field)
        assert.ok(problem.prompt.length > 20)
        assert.equal(problem.options.length, 4)
        assert.equal(new Set(problem.options).size, 4)
        assert.ok(problem.options.includes(problem.answer))
        assert.ok(problem.steps.length >= 3)
      }
    }
  }
})
