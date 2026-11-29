import { useEffect, useMemo, useRef, useState } from 'react'
import { MathDisplay } from './MathDisplay.jsx'
import {
  CIRCUIT_RANGES,
  DEFAULT_CIRCUIT,
  MATERIALS,
  simulateCircuit,
  wordProblem,
} from './circuitModel.js'

// Rounded-rect loop in viewBox coords: battery on the left edge, load on the top edge.
const LOOP_SEGMENTS = [
  { type: 'line', x1: 124, y1: 110, x2: 596, y2: 110 },
  { type: 'arc', cx: 596, cy: 134, r: 24, a0: -90, a1: 0 },
  { type: 'line', x1: 620, y1: 134, x2: 620, y2: 226 },
  { type: 'arc', cx: 596, cy: 226, r: 24, a0: 0, a1: 90 },
  { type: 'line', x1: 596, y1: 250, x2: 124, y2: 250 },
  { type: 'arc', cx: 124, cy: 226, r: 24, a0: 90, a1: 180 },
  { type: 'line', x1: 100, y1: 226, x2: 100, y2: 134 },
  { type: 'arc', cx: 124, cy: 134, r: 24, a0: 180, a1: 270 },
]
const LOOP_LENGTH = LOOP_SEGMENTS.reduce((sum, seg) => sum + (seg.type === 'line' ? Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) : Math.PI * seg.r / 2), 0)

function pointOnLoop(p) {
  let d = ((p % 1) + 1) % 1 * LOOP_LENGTH
  for (const seg of LOOP_SEGMENTS) {
    const len = seg.type === 'line' ? Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1) : Math.PI * seg.r / 2
    if (d <= len) {
      if (seg.type === 'line') {
        const t = d / len
        return { x: seg.x1 + (seg.x2 - seg.x1) * t, y: seg.y1 + (seg.y2 - seg.y1) * t }
      }
      const t = d / len
      const angle = (seg.a0 + (seg.a1 - seg.a0) * t) * Math.PI / 180
      return { x: seg.cx + seg.r * Math.cos(angle), y: seg.cy + seg.r * Math.sin(angle) }
    }
    d -= len
  }
  return { x: LOOP_SEGMENTS[0].x1, y: LOOP_SEGMENTS[0].y1 }
}

const PRESETS = [
  { id: 'standard', label: 'Copper, standard', values: DEFAULT_CIRCUIT },
  { id: 'nichrome', label: 'Nichrome element', values: { materialId: 'nichrome', loadR: 5, emf: 12, internalR: 0.5, length: 2, areaMm2: 1 } },
  { id: 'thick', label: 'Thick cable', values: { areaMm2: 6, loadR: 10, emf: 12, internalR: 0.5, length: 2, materialId: 'copper' } },
  { id: 'long', label: 'Long wire run', values: { length: 9, areaMm2: 1, loadR: 10, emf: 12, internalR: 0.5, materialId: 'copper' } },
  { id: 'weak', label: 'Tired battery', values: { internalR: 4.5, emf: 12, loadR: 10, length: 2, areaMm2: 1, materialId: 'copper' } },
]

function fmt(value, digits = 3) {
  if (!Number.isFinite(value)) return '—'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1000 || abs < 0.001) return value.toExponential(2)
  return String(Number(value.toPrecision(digits)))
}

function CircuitStage({ sim, params, flowMode, electronCount, paused }) {
  const layerRef = useRef(null)
  const stateRef = useRef({ rate: 0.05, dir: -1, paused: false })
  stateRef.current.rate = sim.flowRate
  stateRef.current.dir = flowMode === 'electron' ? -1 : 1
  stateRef.current.paused = paused

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return undefined
    let raf = 0
    let phase = 0.15
    let last = performance.now()
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const { rate, dir, paused } = stateRef.current
      if (!paused) {
        phase = (phase + rate * dir * dt + 1) % 1
        const kids = layer.children
        for (let i = 0; i < kids.length; i += 1) {
          const p = (phase + i / kids.length) % 1
          const pt = pointOnLoop(p)
          kids[i].setAttribute('cx', pt.x.toFixed(2))
          kids[i].setAttribute('cy', pt.y.toFixed(2))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const currentFrac = Math.min(1, sim.current / 4)
  const heatFrac = Math.min(1, sim.powerLoad / 60)
  const wireWidth = 2.5 + Math.sqrt(params.areaMm2) * 1.7
  const wireGlow = 0.25 + currentFrac * 0.6
  const needleAngle = -60 + 120 * Math.min(1, sim.current / 5)
  const insetR = 10 + Math.sqrt(params.areaMm2) * 8
  const carrierDots = Math.min(40, Math.max(5, Math.round(5 + params.areaMm2 * 3)))
  const dots = useMemo(() => Array.from({ length: carrierDots }, (_, i) => {
    const angle = i * 2.399963
    const radius = 0.82 * Math.sqrt((i + 0.5) / carrierDots)
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  }), [carrierDots])

  return (
    <svg viewBox="0 0 720 360" className="circuit-svg" role="img" aria-label="Animated circuit with flowing charges">
      {/* wire loop */}
      <path d="M124,110 H596 A24,24 0 0 1 620,134 V226 A24,24 0 0 1 596,250 H124 A24,24 0 0 1 100,226 V134 A24,24 0 0 1 124,110 Z"
        fill="none" stroke={`rgba(118,185,0,${wireGlow.toFixed(2)})`} strokeWidth={wireWidth} strokeLinejoin="round" />
      {/* battery plates over left edge */}
      <rect x="88" y="156" width="24" height="48" fill="#0b0b0b" />
      <line x1="84" y1="170" x2="116" y2="170" className="circuit-part" strokeWidth="2.4" />
      <line x1="76" y1="192" x2="124" y2="192" className="circuit-part" strokeWidth="5" />
      <text x="62" y="174" className="circuit-label">+</text>
      <text x="62" y="198" className="circuit-label">−</text>
      <text x="66" y="140" className="circuit-label small">ε = {fmt(params.emf)} V</text>
      <text x="66" y="222" className="circuit-label small">r = {fmt(params.internalR)} Ω</text>
      {/* load resistor on top edge */}
      <rect x="438" y="99" width="86" height="22" fill="#0b0b0b" stroke="rgba(118,185,0,.7)" strokeWidth="1.4" />
      <rect x="438" y="99" width="86" height="22" fill={`rgba(255,122,69,${(heatFrac * 0.55).toFixed(2)})`} style={heatFrac > 0.35 ? { filter: 'drop-shadow(0 0 8px rgba(255,122,69,.5))' } : undefined} />
      <text x="481" y="114" textAnchor="middle" className="circuit-label in-box">R = {fmt(params.loadR)} Ω</text>
      <text x="481" y="88" textAnchor="middle" className="circuit-label small">load · P = {fmt(sim.powerLoad)} W</text>
      {/* ammeter on bottom edge */}
      <circle cx="360" cy="250" r="17" fill="#0b0b0b" stroke="rgba(118,185,0,.7)" strokeWidth="1.4" />
      <line x1="360" y1="250" x2={360 + 11 * Math.cos(needleAngle * Math.PI / 180 - Math.PI / 2)} y2={250 + 11 * Math.sin(needleAngle * Math.PI / 180 - Math.PI / 2)} stroke="#A3E635" strokeWidth="2" />
      <text x="360" y="258" textAnchor="middle" className="circuit-label tiny">A</text>
      <text x="360" y="288" textAnchor="middle" className="circuit-label small">I = {fmt(sim.current)} A</text>
      {/* wire dimension labels */}
      <text x="300" y="322" textAnchor="middle" className="circuit-label small">wire: {sim.material.name} · L = {fmt(params.length)} m · A = {fmt(params.areaMm2)} mm²</text>
      {/* current direction arrow */}
      <g className="circuit-arrow">
        <path d={flowMode === 'electron' ? 'M330,110 l-14,-5 v10 Z' : 'M320,110 l14,-5 v10 Z'} fill="#8AE600" />
        <text x="290" y="98" textAnchor="middle" className="circuit-label small">{flowMode === 'electron' ? 'e⁻ drift' : 'I (conventional)'}</text>
      </g>
      {/* cross-section magnifier */}
      <line x1="200" y1="250" x2={230} y2={196} strokeDasharray="3 4" stroke="#3a5a12" strokeWidth="1.2" />
      <circle cx="250" cy="168" r={insetR} className="circuit-inset" />
      {dots.map((dot, i) => <circle key={i} cx={250 + dot.x * insetR} cy={168 + dot.y * insetR} r="2.4" className="circuit-carrier" />)}
      <text x="250" y={168 - insetR - 8} textAnchor="middle" className="circuit-label tiny">cross-section ×40</text>
      <text x="250" y={168 + insetR + 14} textAnchor="middle" className="circuit-label tiny">n = {sim.material.carrierDensity.toExponential(1)} m⁻³</text>
      {/* electrons */}
      <g ref={layerRef} aria-hidden="true">
        {Array.from({ length: electronCount }, (_, i) => <circle key={i} r={flowMode === 'electron' ? 4 : 5} className={flowMode === 'electron' ? 'circuit-electron' : 'circuit-hole'} />)}
      </g>
    </svg>
  )
}

export default function CircuitLab({ onAskTutor, onPractice, reduceMotion = false }) {
  const [params, setParams] = useState(DEFAULT_CIRCUIT)
  const [flowMode, setFlowMode] = useState('electron')
  const [paused, setPaused] = useState(false)
  const [wordTarget, setWordTarget] = useState('current')
  const [revealAnswer, setRevealAnswer] = useState(false)
  const sim = useMemo(() => simulateCircuit(params), [params])
  const word = useMemo(() => wordProblem(wordTarget, params, sim), [wordTarget, params, sim])

  const set = (key) => (event) => setParams((current) => ({ ...current, [key]: Number(event.target.value) }))
  const electronCount = Math.min(48, Math.max(4, Math.round(6 + sim.current * 5)))
  const context = `Circuit simulation: ε = ${params.emf} V, r = ${params.internalR} Ω, load R = ${params.loadR} Ω, ${params.length} m of ${sim.material.name} wire with A = ${params.areaMm2} mm². Results: wire R = ${fmt(sim.wireR)} Ω, I = ${fmt(sim.current)} A, terminal V = ${fmt(sim.terminalV)} V, drift velocity = ${fmt(sim.driftV)} m/s, load power = ${fmt(sim.powerLoad)} W.`

  const equations = [
    { key: 'wireR', latex: `R_{wire}=\\rho\\frac{L}{A}=\\frac{${sim.material.resistivity.toExponential(1)}\\times ${params.length}}{${sim.area.toExponential(1)}}=${fmt(sim.wireR)}\\,\\Omega` },
    { key: 'current', latex: `I=\\frac{\\varepsilon}{R_{wire}+R+r}=\\frac{${params.emf}}{${fmt(sim.totalR)}}=${fmt(sim.current)}\\,\\mathrm{A}` },
    { key: 'terminalV', latex: `V_t=\\varepsilon-Ir=${params.emf}-${fmt(sim.current)}\\times ${params.internalR}=${fmt(sim.terminalV)}\\,\\mathrm{V}` },
    { key: 'driftV', latex: `v_d=\\frac{I}{nAe}=${fmt(sim.driftV)}\\,\\mathrm{m\\,s^{-1}}` },
    { key: 'powerLoad', latex: `P=I^2R=\\left(${fmt(sim.current)}\\right)^2\\times ${params.loadR}=${fmt(sim.powerLoad)}\\,\\mathrm{W}` },
    { key: 'electronsPerSec', latex: `\\frac{N_e}{t}=\\frac{I}{e}=${sim.electronsPerSec.toExponential(2)}\\ \\mathrm{s^{-1}}` },
  ]

  return (
    <div className="circuit-lab-page">
      <div className="page-title-row"><div><p className="eyebrow">WATCH THE CHARGE MOVE</p><h1>See current <em>flow.</em></h1><p className="page-description">A live circuit: drag the sliders and watch how emf, resistance, wire geometry, and internal resistance change the physics.</p></div><span className="level-chip">⚡ Unit 3 lab</span></div>
      <section className="applied-intro circuit-intro"><span className="applied-intro-symbol">⚡</span><div><p className="eyebrow">WHY THIS LIVES HERE</p><h2>Every quiz variable is a slider.</h2><p>Drift velocity, resistivity, internal resistance, and the heating effect — the exact quantities NCERT questions ask about — are live here. Change one and watch the rest respond.</p></div><span className="applied-intro-decoration" aria-hidden="true">I = nAev_d</span></section>

      <div className="circuit-lab-grid">
        <div className="circuit-left-stack">
        <section className="circuit-stage-card">
          <div className="chip-panel-heading"><div><p className="eyebrow">LIVE CIRCUIT</p><h2>{flowMode === 'electron' ? 'Electron drift' : 'Conventional current'}</h2></div>
            <div className="chip-mode-toggle" role="tablist" aria-label="Flow convention">
              <button role="tab" aria-selected={flowMode === 'electron'} className={`chip-mode ${flowMode === 'electron' ? 'active' : ''}`} onClick={() => setFlowMode('electron')}>e⁻ flow</button>
              <button role="tab" aria-selected={flowMode === 'conventional'} className={`chip-mode ${flowMode === 'conventional' ? 'active' : ''}`} onClick={() => setFlowMode('conventional')}>I flow</button>
              <button className={`chip-mode ${paused || reduceMotion ? 'active' : ''}`} onClick={() => setPaused((p) => !p)}>{paused || reduceMotion ? '▶' : '⏸'}</button>
            </div>
          </div>
          <CircuitStage sim={sim} params={params} flowMode={flowMode} electronCount={electronCount} paused={paused || reduceMotion} />
          <div className="circuit-presets">
            {PRESETS.map((preset) => <button key={preset.id} className="circuit-preset" onClick={() => setParams((current) => ({ ...current, ...preset.values }))}>{preset.label}</button>)}
          </div>
          <p className="circuit-honest-note">Real drift velocity here is {fmt(sim.driftV * 1000)} mm/s — the animation exaggerates roughly forty-thousandfold so you can see it.</p>
        </section>

        <section className="chip-spec-card circuit-word-card">
          <div className="chip-panel-heading"><div><p className="eyebrow">WORD PROBLEM</p><h2>{word.title}</h2></div>
            <span className="level-chip">from this circuit</span>
          </div>
          <p className="circuit-word-question">{word.question}</p>
          <p className="circuit-word-hint">{word.hint}</p>
          <div className="circuit-word-actions">
            <button className="button button-subtle" onClick={() => setRevealAnswer((r) => !r)}>{revealAnswer ? 'Hide answer' : 'Show answer'}</button>
            <span className="circuit-word-hint">Tip: click a formula below to change what this problem asks.</span>
          </div>
          {revealAnswer && <div className="circuit-word-answer"><MathDisplay latex={word.answerLatex} displayMode /></div>}
        </section>
        </div>

        <aside className="circuit-side-stack">
          <section className="chip-spec-card">
            <p className="eyebrow">VARIABLES</p>
            <div className="circuit-sliders">
              {Object.entries(CIRCUIT_RANGES).map(([key, range]) => (
                <label key={key} className="chip-slider">
                  <span className="chip-slider-top"><span>{range.label}</span><strong>{fmt(params[key])} {range.unit}</strong></span>
                  <input type="range" min={range.min} max={range.max} step={range.step} value={params[key]} onChange={set(key)} />
                </label>
              ))}
              <label className="chip-slider">
                <span className="chip-slider-top"><span>Wire material (ρ, n)</span><strong>{sim.material.name}</strong></span>
                <select value={params.materialId} onChange={(event) => setParams((current) => ({ ...current, materialId: event.target.value }))}>
                  {MATERIALS.map((material) => <option key={material.id} value={material.id}>{material.name} · ρ = {material.resistivity.toExponential(1)} Ω·m</option>)}
                </select>
              </label>
            </div>
          </section>
          <section className="chip-spec-card">
            <p className="eyebrow">LIVE RESULTS</p>
            <div className="admin-stat"><span>Current</span><strong>{fmt(sim.current)} A</strong></div>
            <div className="admin-stat"><span>Wire resistance</span><strong>{fmt(sim.wireR)} Ω</strong></div>
            <div className="admin-stat"><span>Terminal voltage</span><strong>{fmt(sim.terminalV)} V</strong></div>
            <div className="admin-stat"><span>Drift velocity</span><strong>{fmt(sim.driftV)} m/s</strong></div>
            <div className="admin-stat"><span>Electrons per second</span><strong>{sim.electronsPerSec.toExponential(2)}</strong></div>
            <div className="admin-stat"><span>Heat in load</span><strong>{fmt(sim.powerLoad)} W</strong></div>
          </section>
        </aside>
      </div>

      <div className="circuit-math-grid">
        <section className="chip-spec-card circuit-math-card">
          <p className="eyebrow">THE MATH, LIVE</p>
          <p className="circuit-equation-note">Click a formula to retarget the word problem above.</p>
          <div className="circuit-equations">
            {equations.map((eq) => (
              <button key={eq.key} type="button" className={`circuit-equation${wordTarget === eq.key ? ' active' : ''}`} onClick={() => { setWordTarget(eq.key); setRevealAnswer(false) }}>
                <MathDisplay latex={eq.latex} displayMode />
              </button>
            ))}
          </div>
        </section>
        <section className="chip-spec-card">
          <p className="eyebrow">WHAT TO WATCH FOR</p>
          <ul className="circuit-watch">
            <li><strong>Double the length</strong> → wire R doubles, current drops (R = ρL/A).</li>
            <li><strong>Double the area</strong> → wire R halves <em>and</em> more carriers appear in the cross-section — drift velocity still falls for a given I.</li>
            <li><strong>Raise internal r</strong> → terminal voltage sags below emf: the "weak battery" question.</li>
            <li><strong>Swap to Nichrome</strong> → ρ jumps ~65× — same wire, far more heating.</li>
          </ul>
          <button className="button button-subtle" onClick={() => onAskTutor(context)}>Ask the tutor about this circuit</button>
          <button className="button button-primary" onClick={() => onPractice("Ohm's Law")}>Practice Ohm's Law</button>
        </section>
      </div>
    </div>
  )
}
