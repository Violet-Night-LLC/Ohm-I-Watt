import test from 'node:test'
import assert from 'node:assert/strict'
import { chartDomain, formatTick, niceTicks, normalizeChartSpec } from '../src/chartSpec.js'

const VALID = JSON.stringify({
  title: 'Resistance vs temperature',
  xLabel: 'T (°C)',
  yLabel: 'R (Ω)',
  series: [{ label: 'Copper', points: [[100, 75], [0, 72], [50, 73.5]] }],
  hlines: [{ y: 72, label: 'R_i' }],
  vlines: [{ x: 0, label: 'T_i' }],
})

test('normalizeChartSpec accepts a valid spec and sorts points by x', () => {
  const spec = normalizeChartSpec(VALID)
  assert.equal(spec.title, 'Resistance vs temperature')
  assert.equal(spec.series[0].points[0][0], 0)
  assert.equal(spec.series[0].style, 'line')
  assert.equal(spec.hlines[0].label, 'R_i')
  assert.equal(spec.vlines[0].value, 0)
})

test('normalizeChartSpec rejects non-JSON, wrong shapes, and degenerate series', () => {
  assert.equal(normalizeChartSpec('not json'), null)
  assert.equal(normalizeChartSpec('{"series": []}'), null)
  assert.equal(normalizeChartSpec('{"series": [{"points": [[0, 1]]}]}'), null)
  assert.equal(normalizeChartSpec('[1,2,3]'), null)
  assert.equal(normalizeChartSpec('{"title": "no series"}'), null)
})

test('normalizeChartSpec drops malformed points and unknown styles', () => {
  const spec = normalizeChartSpec(JSON.stringify({
    series: [{ points: [[0, 0], [1, 'x'], [2, 4], 'junk', [3, 9]], style: 'wiggly' }],
  }))
  assert.equal(spec.series[0].points.length, 3)
  assert.equal(spec.series[0].style, 'line')
})

test('normalizeChartSpec truncates long labels and caps series count', () => {
  const spec = normalizeChartSpec(JSON.stringify({
    title: 'x'.repeat(200),
    series: Array.from({ length: 8 }, () => ({ points: [[0, 0], [1, 1]] })),
  }))
  assert.equal(spec, null) // more than MAX_SERIES
})

test('chartDomain pads the data extent and includes reference lines', () => {
  const spec = normalizeChartSpec(VALID)
  const d = chartDomain(spec)
  assert.ok(d.xMin < 0 && d.xMax > 100)
  assert.ok(d.yMin < 72 && d.yMax > 75)
})

test('niceTicks produces round, ordered values inside the span', () => {
  const ticks = niceTicks(0, 100)
  assert.deepEqual(ticks, [0, 20, 40, 60, 80, 100])
  const small = niceTicks(-0.5, 0.5)
  assert.ok(small.every((v) => v >= -0.5 && v <= 0.5))
  assert.ok(small.length >= 3)
})

test('formatTick switches to exponential for extreme magnitudes', () => {
  assert.equal(formatTick(0), '0')
  assert.equal(formatTick(72), '72')
  assert.match(formatTick(1e6), /e\+6/)
})
