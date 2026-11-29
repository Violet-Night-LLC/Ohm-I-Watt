import { chartDomain, formatTick, niceTicks } from './chartSpec.js'
import './chart.css'

const COLORS = ['#A3E635', '#4DD0E1', '#FF7A45', '#D4B8FF', '#FFD166', '#8AE600']
const W = 640
const H = 340
const M = { left: 60, right: 18, top: 34, bottom: 48 }

export default function Chart({ spec }) {
  const { xMin, xMax, yMin, yMax } = chartDomain(spec)
  const px = (x) => M.left + ((x - xMin) / (xMax - xMin)) * (W - M.left - M.right)
  const py = (y) => H - M.bottom - ((y - yMin) / (yMax - yMin)) * (H - M.top - M.bottom)
  const xTicks = niceTicks(xMin, xMax)
  const yTicks = niceTicks(yMin, yMax)
  const showLegend = spec.series.length > 1 || spec.series.some((s) => s.label)

  return (
    <figure className="math-chart">
      {spec.title && <figcaption className="math-chart-title">{spec.title}</figcaption>}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spec.title || 'Model-generated graph'}>
        {yTicks.map((tick) => (
          <g key={`y${tick}`}>
            <line x1={M.left} x2={W - M.right} y1={py(tick)} y2={py(tick)} className="math-chart-grid" />
            <text x={M.left - 8} y={py(tick) + 3} textAnchor="end" className="math-chart-tick">{formatTick(tick)}</text>
          </g>
        ))}
        {xTicks.map((tick) => (
          <g key={`x${tick}`}>
            <line x1={px(tick)} x2={px(tick)} y1={M.top} y2={H - M.bottom} className="math-chart-grid" />
            <text x={px(tick)} y={H - M.bottom + 16} textAnchor="middle" className="math-chart-tick">{formatTick(tick)}</text>
          </g>
        ))}
        <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} className="math-chart-axis" />
        <line x1={M.left} x2={M.left} y1={M.top} y2={H - M.bottom} className="math-chart-axis" />
        {spec.xLabel && <text x={(M.left + W - M.right) / 2} y={H - 8} textAnchor="middle" className="math-chart-label">{spec.xLabel}</text>}
        {spec.yLabel && <text x={14} y={(M.top + H - M.bottom) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(M.top + H - M.bottom) / 2})`} className="math-chart-label">{spec.yLabel}</text>}
        {spec.hlines.map((line, i) => (
          <g key={`h${i}`}>
            <line x1={M.left} x2={W - M.right} y1={py(line.value)} y2={py(line.value)} className="math-chart-ref" />
            {line.label && <text x={W - M.right - 4} y={py(line.value) - 4} textAnchor="end" className="math-chart-ref-label">{line.label}</text>}
          </g>
        ))}
        {spec.vlines.map((line, i) => (
          <g key={`v${i}`}>
            <line x1={px(line.value)} x2={px(line.value)} y1={M.top} y2={H - M.bottom} className="math-chart-ref" />
            {line.label && <text x={px(line.value) + 4} y={M.top + 12} className="math-chart-ref-label">{line.label}</text>}
          </g>
        ))}
        {spec.series.map((serie, i) => {
          const color = COLORS[i % COLORS.length]
          const points = serie.points.map(([x, y]) => `${px(x).toFixed(1)},${py(y).toFixed(1)}`).join(' ')
          return (
            <g key={i}>
              {serie.style !== 'scatter' && <polyline points={points} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeDasharray={serie.style === 'dashed' ? '7 5' : undefined} />}
              {serie.points.map(([x, y], j) => (
                <circle key={j} cx={px(x)} cy={py(y)} r={serie.style === 'scatter' ? 3.4 : 2.4} fill={color} />
              ))}
            </g>
          )
        })}
        {showLegend && (
          <g className="math-chart-legend">
            {spec.series.map((serie, i) => (
              <g key={i} transform={`translate(${M.left + 8}, ${M.top + 10 + i * 16})`}>
                <line x1="0" x2="18" y1="0" y2="0" stroke={COLORS[i % COLORS.length]} strokeWidth="2.2" strokeDasharray={serie.style === 'dashed' ? '5 3' : undefined} />
                <text x="24" y="3.5" className="math-chart-tick">{serie.label || `Series ${i + 1}`}</text>
              </g>
            ))}
          </g>
        )}
      </svg>
    </figure>
  )
}
