import test from 'node:test'
import assert from 'node:assert/strict'
import { leafLabels, netGroup, netInput, resistorLeaf, solverLine } from '../src/circuitNet.js'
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
