// Chart spec helpers — parse and normalize the `graph` fenced-block JSON
// that models may emit, and compute display domains/ticks. Pure for testability.
//
// Schema:
// {
//   title?: string, xLabel?: string, yLabel?: string,
//   series: [{ label?: string, style?: 'line'|'dashed'|'scatter', points: [[x, y], ...] }],
//   hlines?: [{ y: number, label?: string }],
//   vlines?: [{ x: number, label?: string }]
// }

export const GRAPH_OUTPUT_GUIDANCE = 'When a plot would genuinely help the explanation (for example resistance vs temperature, I-V characteristics, waveforms, or field profiles), you may include ONE fenced code block with the language tag `graph` whose body is a single JSON object of this shape: {"title": "optional", "xLabel": "optional", "yLabel": "optional", "series": [{"label": "optional", "style": "line", "points": [[x, y], [x, y]]}], "hlines": [{"y": number, "label": "optional"}], "vlines": [{"x": number, "label": "optional"}]}. The block must contain valid JSON only — no comments or trailing commas — with at most 4 series and 12 points per series; style is one of line, dashed, or scatter. Do not emit a graph for every answer; use it only where a visual curve carries real meaning.'

const MAX_SERIES = 6
const MAX_POINTS = 400
const MAX_LABEL = 60
const STYLES = new Set(['line', 'dashed', 'scatter'])

function cleanLabel(value) {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, MAX_LABEL)
}

function isPoint(value) {
  return Array.isArray(value) && value.length === 2 && value.every((n) => Number.isFinite(n))
}

export function normalizeChartSpec(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  if (!Array.isArray(raw.series) || !raw.series.length || raw.series.length > MAX_SERIES) return null

  const series = []
  for (const entry of raw.series) {
    if (!entry || typeof entry !== 'object' || !Array.isArray(entry.points)) return null
    const points = entry.points.filter(isPoint).slice(0, MAX_POINTS)
    if (points.length < 2) return null
    points.sort((a, b) => a[0] - b[0])
    series.push({
      label: cleanLabel(entry.label),
      style: STYLES.has(entry.style) ? entry.style : 'line',
      points,
    })
  }

  const refLines = (list, key) => (Array.isArray(list) ? list
    .filter((item) => item && Number.isFinite(item[key]))
    .slice(0, 6)
    .map((item) => ({ value: item[key], label: cleanLabel(item.label) })) : [])

  return {
    title: cleanLabel(raw.title),
    xLabel: cleanLabel(raw.xLabel),
    yLabel: cleanLabel(raw.yLabel),
    series,
    hlines: refLines(raw.hlines, 'y'),
    vlines: refLines(raw.vlines, 'x'),
  }
}

export function chartDomain(spec) {
  let xMin = Infinity
  let xMax = -Infinity
  let yMin = Infinity
  let yMax = -Infinity
  for (const serie of spec.series) {
    for (const [x, y] of serie.points) {
      xMin = Math.min(xMin, x); xMax = Math.max(xMax, x)
      yMin = Math.min(yMin, y); yMax = Math.max(yMax, y)
    }
  }
  for (const line of spec.hlines) { yMin = Math.min(yMin, line.value); yMax = Math.max(yMax, line.value) }
  for (const line of spec.vlines) { xMin = Math.min(xMin, line.value); xMax = Math.max(xMax, line.value) }
  const padX = (xMax - xMin) * 0.08 || Math.abs(xMin) * 0.1 || 1
  const padY = (yMax - yMin) * 0.12 || Math.abs(yMin) * 0.1 || 1
  return { xMin: xMin - padX, xMax: xMax + padX, yMin: yMin - padY, yMax: yMax + padY }
}

// Round-ish tick values spanning [min, max]; count is approximate.
export function niceTicks(min, max, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) return []
  const span = max - min
  const rough = span / count
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => span / s <= count + 1) || 10 * magnitude
  const ticks = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-12; v += step) ticks.push(Number(v.toPrecision(12)))
  return ticks.slice(0, 12)
}

export function formatTick(value) {
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 10000 || abs < 0.01) return value.toExponential(1)
  return String(Number(value.toPrecision(4)))
}
