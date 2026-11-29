import test from 'node:test'
import assert from 'node:assert/strict'
import { E12_SERIES, LED_PRESETS, ledResistor, nearestE12, voltageDivider } from '../src/benchTools.js'

test('voltageDivider splits the supply and reports branch quantities', () => {
  const out = voltageDivider({ vin: 12, r1: 1000, r2: 2000 })
  assert.ok(Math.abs(out.vout - 8) < 1e-9)
  assert.ok(Math.abs(out.current - 0.004) < 1e-9)
  assert.ok(Math.abs(out.powerR1 - 0.016) < 1e-9)
  assert.ok(Math.abs(out.powerR2 - 0.032) < 1e-9)
})

test('voltageDivider rejects zero total resistance', () => {
  assert.throws(() => voltageDivider({ vin: 9, r1: 0, r2: 0 }), /greater than zero/)
})

test('nearestE12 rounds to the closest standard value', () => {
  assert.equal(nearestE12(460), 470)
  assert.equal(nearestE12(1000), 1000)
  assert.equal(nearestE12(310), 330)
})

test('nearestE12 in up mode never returns a value below the target', () => {
  assert.equal(nearestE12(460, 'up'), 470)
  assert.equal(nearestE12(471, 'up'), 560)
  assert.equal(nearestE12(820, 'up'), 820)
  for (const target of [5, 47, 999, 12345]) {
    assert.ok(nearestE12(target, 'up') >= target)
  }
})

test('ledResistor computes the required value and a safe standard pick', () => {
  const result = ledResistor({ supply: 9, forwardVoltage: 2, currentMa: 20 })
  assert.ok(Math.abs(result.requiredR - 350) < 1e-9)
  assert.equal(result.standardR, 390)
  assert.ok(result.actualCurrentMa <= 20)
  assert.ok(result.resistorPower > 0)
  assert.ok(result.rating >= result.resistorPower / 0.6)
})

test('ledResistor refuses a supply below the LED forward voltage', () => {
  assert.throws(() => ledResistor({ supply: 2, forwardVoltage: 3.2, currentMa: 20 }), /must exceed/)
})

test('every LED preset has a plausible forward voltage', () => {
  for (const led of LED_PRESETS) {
    assert.ok(led.forwardVoltage > 1 && led.forwardVoltage < 5)
  }
  assert.ok(E12_SERIES.length === 12)
})
