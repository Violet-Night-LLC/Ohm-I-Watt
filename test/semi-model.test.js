import test from 'node:test'
import assert from 'node:assert/strict'
import { PHYS_DEFAULTS, SEMI_MATERIALS, depletionState, semiMaterial, thermalHopRate } from '../src/semiModel.js'

test('thermal hop rate decreases with band gap at fixed temperature', () => {
  const ge = thermalHopRate(0.7, 300)
  const si = thermalHopRate(1.1, 300)
  const sio2 = thermalHopRate(5.0, 300)
  assert.ok(ge > si, 'germanium should hop faster than silicon at 300 K')
  assert.ok(si > sio2, 'silicon should hop faster than an insulator')
  assert.ok(sio2 <= 0.01, 'insulator rate should be clamped near zero')
})

test('thermal hop rate increases with temperature at fixed gap', () => {
  const cold = thermalHopRate(1.1, 250)
  const warm = thermalHopRate(1.1, 300)
  const hot = thermalHopRate(1.1, 550)
  assert.ok(warm > cold)
  assert.ok(hot > warm)
})

test('depletion width narrows under forward bias and widens in reverse', () => {
  const eq = depletionState(0)
  const fwd = depletionState(0.7)
  const rev = depletionState(-4)
  assert.ok(fwd.widthFrac < eq.widthFrac)
  assert.ok(eq.widthFrac < rev.widthFrac)
  assert.equal(eq.mode, 'equilibrium')
  assert.equal(rev.mode, 'reverse')
})

test('forward flow only above the diode knee', () => {
  assert.equal(depletionState(0.4).flowFrac, 0)
  assert.equal(depletionState(0.6).mode, 'forward')
  assert.ok(depletionState(0.6).flowFrac > 0)
  assert.equal(depletionState(-3).flowFrac, 0)
})

test('semiMaterial falls back to silicon and every material has a positive gap', () => {
  assert.equal(semiMaterial('nonexistent').id, 'si')
  assert.equal(semiMaterial(PHYS_DEFAULTS.materialId).id, PHYS_DEFAULTS.materialId)
  for (const m of SEMI_MATERIALS) assert.ok(m.bandGapEv > 0)
})
