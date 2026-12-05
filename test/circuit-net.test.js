import test from 'node:test'
import assert from 'node:assert/strict'
import { collectLeaves, leafLabels, netGroup, netInput, resistorLeaf, solverLine, solverLineToTree } from '../src/circuitNet.js'
import { solveMathInput } from '../src/math.js'

// crypto.randomUUID needs a secure context in some runtimes
if (!globalThis.crypto?.randomUUID) {
  const { randomUUID } = await import('node:crypto')
  globalThis.crypto = { ...(globalThis.crypto || {}), randomUUID }
}

test('circuit builder trees render to solver net expressions', () => {
  const r1 = resistorLeaf()
  const r2 = resistorLeaf()
  const r3 = resistorLeaf()
  const tree = netGroup('parallel', [r1, netGroup('series', [r2, r3])])
  assert.deepEqual(leafLabels(tree), ['R1', 'R2', 'R3'])
  assert.equal(netInput(tree), 'R1 || (R2 + R3)')
})

test('builder solver line round-trips through the math engine', () => {
  const r1 = resistorLeaf()
  const r2 = resistorLeaf()
  const r3 = resistorLeaf()
  const tree = netGroup('parallel', [r1, netGroup('series', [r2, r3])])
  const line = solverLine(tree, {
    values: { R1: '2*R0', R2: 'R0', R3: 'R0' },
    supply: { kind: 'P', element: 'R1', value: 'P0' },
    find: { symbol: 'P', element: 'R3' },
  })
  assert.equal(line, 'net = R1 || (R2 + R3), R1 = 2*R0, R2 = R0, R3 = R0, P1 = P0, find P3')
  assert.equal(solveMathInput('Series/Parallel', line).answer, 'P3 = P0/2')
})

test('builder emits numeric supply and element current finds', () => {
  const r1 = resistorLeaf()
  const r2 = resistorLeaf()
  const r3 = resistorLeaf()
  const tree = netGroup('parallel', [netGroup('series', [r1, r2]), r3])
  const line = solverLine(tree, {
    values: { R1: '5', R2: '10', R3: '15' },
    supply: { kind: 'V', value: '12' },
    find: { symbol: 'I', element: 'R3' },
  })
  assert.equal(solveMathInput('Series/Parallel', line).answer, 'I3 = (4/5)·A')
})

function roundTrip(line) {
  const parsed = solverLineToTree(line)
  const values = {}
  collectLeaves(parsed.tree).forEach((leaf, index) => {
    if (parsed.valuesById[leaf.id]) values[`R${index + 1}`] = parsed.valuesById[leaf.id]
  })
  const rebuilt = solverLine(parsed.tree, { values, supply: parsed.supply, find: parsed.find })
  return [rebuilt, ...parsed.extras].filter(Boolean).join(', ')
}

test('solver lines parse back into builder trees (image import path)', () => {
  assert.equal(
    roundTrip('net = R1 + (R2 || R3), R1 = 10, R2 = 2*R0, R3 = 20, V = 12, find I2'),
    'net = R1 + (R2 || R3), R1 = 10, R2 = 2*R0, R3 = 20, V = 12, find I2',
  )
  const parsed = solverLineToTree('net = R1 + (R2 || R3), R1 = 10, R2 = 20, R3 = 30, V = 12')
  assert.equal(solveMathInput('Series/Parallel', roundTrip('net = R1 + (R2 || R3), R1 = 10, R2 = 20, R3 = 30, V = 12')).answer.length > 0, true)
  assert.equal(collectLeaves(parsed.tree).length, 3)
})

test('flat series/parallel keyword lines build flat groups', () => {
  const parsed = solverLineToTree('R1 = 10, R2 = 20, R3 = 5, parallel')
  assert.equal(parsed.tree.kind, 'parallel')
  assert.equal(parsed.tree.children.length, 3)
})

test('import keeps symbolic bases and duplicate givens as extras', () => {
  const parsed = solverLineToTree('net = R1=2*R0 || R2=R0, R0 = 5, V = 12, I = 3')
  assert.deepEqual(parsed.extras.sort(), ['I = 3', 'R0 = 5'])
  assert.deepEqual(parsed.supply, { kind: 'V', value: '12' })
  const emitted = roundTrip('net = R1=2*R0 || R2=R0, R0 = 5, V = 12, I = 3')
  assert.equal(emitted.includes('R0 = 5'), true)
  assert.equal(emitted.includes('I = 3'), true)
})
