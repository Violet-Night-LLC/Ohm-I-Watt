import { useEffect, useRef, useState } from 'react'

const SCALES = [
  {
    id: 'chip', size: '~1 cm', title: 'The die in your hand',
    caption: 'A packaged chip. Under the lid, ~10 billion transistors switch together — every pulse is a computation.',
    measure: 'Centimetres (cm) and millimetres — the scale your eye and a ruler resolve. The smallest detail you can see unaided is ~0.1 mm.',
    symbols: 'V (volts), I (amps), f (clock frequency, GHz), IPC (instructions per cycle), TDP (watts of heat). Blocks: ALU, cache, bus.',
  },
  {
    id: 'gates', size: '~10 µm', title: 'Interconnects and logic',
    caption: 'Metal traces carry charge between gates. Each pulse traveling a wire is billions of electrons drifting in step.',
    measure: 'Micrometres (µm, 10⁻⁶ m) — a human hair is ~50 µm across; this is the limit of optical microscopes.',
    symbols: 'τ (RC delay), fan-out, gate count. Current is still treated as a smooth flow — carriers averaged into I.',
  },
  {
    id: 'transistor', size: '~100 nm', title: 'One MOSFET',
    caption: 'The gate electrode creates a field that opens a channel — electrons drift source → drain only while the gate is on.',
    measure: 'Nanometres (nm, 10⁻⁹ m) — the famous "process node" number (5 nm, 3 nm) lives at this scale. Visible light (400–700 nm) can no longer image it.',
    symbols: 'V_GS, V_TH (threshold voltage), E-field across the gate oxide, channel, n+ doped source/drain.',
  },
  {
    id: 'lattice', size: '~1 nm', title: 'The silicon lattice',
    caption: 'Atoms locked in a crystal, vibrating with heat. One phosphorus dopant (orange) donates its spare electron — that is n-type silicon.',
    measure: 'Ångströms to nanometres — Si atoms sit ~0.24 nm apart; the lattice spacing sets the scale.',
    symbols: 'Si, P, B (dopants), covalent bonds, phonons (lattice vibration), n-type / p-type doping notation.',
  },
  {
    id: 'atom', size: '~100 pm', title: 'Inside one atom',
    caption: 'The electron is not a tiny planet — it is a probability cloud flickering around the nucleus. You are seeing where it could be found.',
    measure: 'Picometres (pm, 10⁻¹² m) — atomic diameters run ~100–300 pm. Beyond diffraction — only scanned probes and X-rays resolve this.',
    symbols: 'e⁻, nucleus, orbitals (s, p, d), ψ (the wavefunction — probability density, not a path), ℏ.',
  },
  {
    id: 'nucleus', size: '~10 fm', title: 'The nucleus itself',
    caption: 'Protons and neutrons bound by the strong force — and inside each nucleon, three quarks held together by gluons.',
    measure: 'Femtometres (fm, 10⁻¹⁵ m — "fermi"). Protons are ~0.84 fm wide; the strong force dominates everything else here.',
    symbols: 'p, n (nucleons), u/d quarks, g (gluons), QCD, binding energy E = Δmc².',
  },
  {
    id: 'planck', size: '~10⁻³⁵ m', title: 'Below meaning — the Planck floor',
    caption: 'The Planck length: below this, "position" and "distance" may stop meaning anything. Spacetime itself is thought to foam — entirely speculative: no one has ever probed this scale.',
    measure: 'The Planck length ℓ_P ≈ 1.6×10⁻³⁵ m — built purely from ℏ, G, and c. Smaller than a proton by ~20 orders of magnitude.',
    symbols: 'ℏ (Planck constant), G (gravity), c (light speed), ℓ_P, strings, quantum foam, loop quantum gravity — hypotheses, not observations.',
  },
]

const LANE_Y = [95, 150, 205]
const GATE_Y = [80, 120, 160, 200, 240]
const QUARK_COLORS = ['#8AE600', '#FFB86B', '#D4B8FF']
const DOT_COUNTS = { chip: 15, gates: 16, transistor: 14, lattice: 5, atom: 34, nucleus: 3, planck: 22 }

const LATTICE_ATOMS = (() => {
  const atoms = []
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      atoms.push({ x: 120 + c * 60 + (r % 2) * 30, y: 75 + r * 50, dopant: r === 1 && c === 4 })
    }
  }
  return atoms
})()

const NUCLEONS = [
  { x: 240, y: 130, p: true }, { x: 270, y: 130, p: false },
  { x: 225, y: 156, p: false }, { x: 255, y: 156, p: true }, { x: 285, y: 156, p: false },
  { x: 240, y: 182, p: false }, { x: 270, y: 182, p: true },
]

function Scaffold({ level, gateOn }) {
  switch (level) {
    case 'chip':
      return (
        <g>
          <rect x="60" y="40" width="600" height="220" rx="16" className="chip-package" />
          <rect x="90" y="65" width="540" height="170" rx="8" className="chip-die" />
          {LANE_Y.map((y) => <line key={y} x1="90" y1={y} x2="630" y2={y} stroke="rgba(118,185,0,.18)" strokeWidth="10" />)}
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">packaged silicon die · activity pulses moving between core blocks</text>
        </g>
      )
    case 'gates':
      return (
        <g>
          <rect x="50" y="55" width="620" height="200" rx="10" className="chip-die" opacity="0.4" />
          {GATE_Y.map((y) => <line key={y} x1="60" y1={y} x2="660" y2={y} className="dive-trace" />)}
          {[110, 250, 390, 530].map((x) => <rect key={x} x={x} y="146" width="60" height="28" rx="4" className="zoom-gate" />)}
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">interconnect traces · gate cells sit below the metal layers</text>
        </g>
      )
    case 'transistor':
      return (
        <g>
          <rect x="140" y="170" width="440" height="80" rx="6" className="zoom-substrate" />
          <rect x="170" y="170" width="90" height="50" rx="8" className="zoom-well" />
          <rect x="460" y="170" width="90" height="50" rx="8" className="zoom-well" />
          <rect x="270" y="152" width="180" height="14" className="zoom-oxide" />
          <rect x="280" y="120" width="160" height="28" rx="4" fill={gateOn ? '#76B900' : '#2a3a14'} stroke="#76B900" strokeWidth="1.2" />
          <text x="360" y="139" textAnchor="middle" fill={gateOn ? '#000' : '#8AE600'} fontSize="11" fontWeight="700">GATE {gateOn ? 'ON' : 'OFF'}</text>
          {gateOn && [0, 1, 2].map((i) => <line key={i} x1={310 + i * 50} y1="166" x2={310 + i * 50} y2="196" stroke="#A3E635" strokeWidth="1" strokeDasharray="2 3" opacity="0.6" />)}
          <text x="215" y="200" textAnchor="middle" className="circuit-label tiny">source n+</text>
          <text x="505" y="200" textAnchor="middle" className="circuit-label tiny">drain n+</text>
          <text x="360" y="200" textAnchor="middle" className="circuit-label tiny">channel ({gateOn ? 'conducting' : 'pinched off'})</text>
          <text x="360" y="235" textAnchor="middle" className="circuit-label tiny">p-type substrate</text>
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">{gateOn ? 'channel open — electrons drifting across' : 'gate off — carriers pile up at the source, current stops'}</text>
        </g>
      )
    case 'lattice':
      return (
        <g>
          <text x={120 + 4 * 60 + 30} y="52" textAnchor="middle" className="circuit-label small">P dopant — 5th electron is free</text>
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">Si atoms vibrate in place (heat); the spare e⁻ wanders the crystal</text>
        </g>
      )
    case 'atom':
      return (
        <g>
          <circle cx="360" cy="150" r="10" fill="#8AE600" />
          <circle cx="360" cy="150" r="14" fill="none" stroke="#8AE600" strokeWidth="1" opacity="0.5" />
          <ellipse cx="360" cy="150" rx="115" ry="85" fill="none" stroke="rgba(163,230,53,.25)" strokeWidth="1" strokeDasharray="4 5" />
          <text x="360" y="154" textAnchor="middle" fill="#000" fontSize="8" fontWeight="700">nucleus</text>
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">each flicker = where a measurement could find the electron</text>
        </g>
      )
    case 'nucleus':
      return (
        <g>
          <circle cx="520" cy="150" r="52" fill="none" stroke="rgba(255,184,107,.5)" strokeWidth="1.4" strokeDasharray="4 4" />
          <text x="520" y="88" textAnchor="middle" className="circuit-label tiny">inside one proton — three quarks</text>
          <text x="248" y="52" textAnchor="middle" className="circuit-label small">nucleus — protons ⊕ + neutrons n</text>
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">quarks never appear alone — the strong force confines them</text>
        </g>
      )
    case 'planck':
      return (
        <g>
          {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={70 + i * 72} y1="55" x2={70 + i * 72} y2="245" className="dive-foam-line" />)}
          {Array.from({ length: 4 }, (_, i) => <line key={`h${i}`} x1="70" y1={55 + i * 63} x2="650" y2={55 + i * 63} className="dive-foam-line" />)}
          <text x="360" y="282" textAnchor="middle" className="circuit-label tiny">SPECULATIVE — spacetime itself may fluctuate at this scale; nothing here has ever been observed</text>
        </g>
      )
    default:
      return null
  }
}

function DiveStage({ level, paused }) {
  const layerRef = useRef(null)
  const atomRef = useRef(null)
  const nucleonRef = useRef(null)
  const particlesRef = useRef([])
  const [gateOn, setGateOn] = useState(true)
  const stateRef = useRef({})
  stateRef.current = { level, paused, gateOn }

  useEffect(() => {
    if (level !== 'transistor' || paused) return undefined
    const id = setInterval(() => setGateOn((g) => !g), 2200)
    return () => clearInterval(id)
  }, [level, paused])

  const dotCount = DOT_COUNTS[level] || 0

  useEffect(() => {
    let raf = 0
    let last = performance.now()
    particlesRef.current = []
    const rnd = (a, b) => a + Math.random() * (b - a)
    const initFor = (lv, n) => {
      if (lv === 'chip') return Array.from({ length: n }, (_, i) => ({ x: rnd(90, 630), y: LANE_Y[i % 3], vx: rnd(60, 140) }))
      if (lv === 'gates') return Array.from({ length: n }, (_, i) => ({ x: rnd(60, 660), y: GATE_Y[i % 5], vx: rnd(50, 120) }))
      if (lv === 'transistor') return Array.from({ length: n }, () => ({ x: rnd(150, 300), y: 0, vx: 0 }))
      if (lv === 'lattice') return Array.from({ length: n }, () => ({ x: rnd(90, 630), y: rnd(70, 230), vx: rnd(-40, 40), vy: rnd(-25, 25) }))
      if (lv === 'atom') return Array.from({ length: n }, () => ({ x: 360, y: 150, life: Math.random() }))
      if (lv === 'nucleus') return Array.from({ length: n }, (_, i) => ({ phase: (i / n) * Math.PI * 2 }))
      if (lv === 'planck') return Array.from({ length: n }, () => ({ hx: rnd(80, 640), hy: rnd(60, 240), phase: rnd(0, 6.28), life: rnd(0.5, 2) }))
      return []
    }
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const s = stateRef.current
      const layer = layerRef.current
      if (layer && !s.paused) {
        const kids = layer.children
        if (particlesRef.current.length !== kids.length) particlesRef.current = initFor(s.level, kids.length)
        for (let i = 0; i < kids.length; i += 1) {
          const p = particlesRef.current[i]
          if (s.level === 'chip' || s.level === 'gates') {
            p.x += p.vx * dt
            const edge = s.level === 'chip' ? 630 : 660
            const start = s.level === 'chip' ? 90 : 60
            if (p.x > edge) p.x = start
          } else if (s.level === 'transistor') {
            if (s.gateOn) {
              p.vx = Math.min(170, p.vx + 300 * dt)
              p.x += p.vx * dt
              if (p.x > 555) { p.x = 175; p.vx = 40 }
            } else {
              p.vx = Math.max(0, p.vx - 500 * dt)
              p.x += p.vx * dt
              if (p.x > 268) p.x = 268 + Math.random() * 4
            }
            p.y = 178 + ((i * 7) % 34)
          } else if (s.level === 'lattice') {
            if (Math.random() < 0.8 * dt) { p.vx = rnd(-40, 40); p.vy = rnd(-25, 25) }
            p.x = Math.min(630, Math.max(90, p.x + p.vx * dt))
            p.y = Math.min(230, Math.max(70, p.y + p.vy * dt))
          } else if (s.level === 'atom') {
            p.life -= dt * rnd(0.8, 1.6)
            if (p.life <= 0) {
              const a = Math.random() * Math.PI * 2
              const r = 55 + Math.random() * 60
              p.x = 360 + Math.cos(a) * r * 1.05
              p.y = 150 + Math.sin(a) * r * 0.75
              p.life = rnd(0.2, 1)
            }
            kids[i].setAttribute('opacity', Math.min(1, Math.max(0, p.life * 2.5)).toFixed(2))
          } else if (s.level === 'nucleus') {
            p.phase += dt * 1.6
            p.x = 520 + Math.cos(p.phase) * 26 + Math.cos(p.phase * 0.7 + i) * 6
            p.y = 150 + Math.sin(p.phase) * 20 + Math.sin(p.phase * 0.9 + i * 2) * 5
          } else if (s.level === 'planck') {
            p.phase += dt * 3
            p.life -= dt
            if (p.life <= 0) {
              p.hx = rnd(80, 640)
              p.hy = rnd(60, 240)
              p.life = rnd(0.4, 1.6)
            }
            p.x = p.hx + Math.sin(now / 180 + i * 2.9) * 8
            p.y = p.hy + Math.cos(now / 220 + i * 1.3) * 8
            kids[i].setAttribute('r', (2.5 + Math.sin(p.phase) * 1.8).toFixed(2))
          }
          kids[i].setAttribute('cx', p.x.toFixed(1))
          kids[i].setAttribute('cy', p.y.toFixed(1))
        }
        const atoms = atomRef.current?.children
        if (atoms && s.level === 'lattice') {
          for (let i = 0; i < atoms.length; i += 1) {
            atoms[i].setAttribute('transform', `translate(${(Math.sin(now / 300 + i * 1.7) * 1.8).toFixed(1)},${(Math.cos(now / 350 + i * 2.3) * 1.8).toFixed(1)})`)
          }
        }
        const nucleons = nucleonRef.current?.children
        if (nucleons && s.level === 'nucleus') {
          for (let i = 0; i < nucleons.length; i += 1) {
            nucleons[i].setAttribute('transform', `translate(${(Math.sin(now / 280 + i * 2.1) * 2).toFixed(1)},${(Math.cos(now / 320 + i * 1.4) * 2).toFixed(1)})`)
          }
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [level])

  return (
    <svg viewBox="0 0 720 300" className="circuit-svg micro-svg" role="img" aria-label="Scale dive view">
      <Scaffold level={level} gateOn={gateOn} />
      {level === 'lattice' && (
        <g ref={atomRef}>
          {LATTICE_ATOMS.map((a, i) => (
            <g key={i}>
              <circle cx={a.x} cy={a.y} r="13" fill={a.dopant ? 'rgba(255,184,107,.25)' : 'rgba(118,185,0,.12)'} stroke={a.dopant ? '#FFB86B' : 'rgba(118,185,0,.5)'} strokeWidth={a.dopant ? 2 : 1.2} />
              {!a.dopant && i % 9 !== 8 && <line x1={a.x + 13} y1={a.y} x2={a.x + 47} y2={a.y} stroke="rgba(118,185,0,.3)" strokeWidth="2" />}
            </g>
          ))}
        </g>
      )}
      {level === 'nucleus' && (
        <g ref={nucleonRef}>
          {NUCLEONS.map((n, i) => (
            <g key={i}>
              <circle cx={n.x} cy={n.y} r="15" fill={n.p ? 'rgba(138,230,0,.2)' : 'rgba(120,140,160,.25)'} stroke={n.p ? '#8AE600' : '#7a8ba0'} strokeWidth="1.4" />
              <text x={n.x} y={n.y + 4} textAnchor="middle" className="circuit-label tiny">{n.p ? '+' : 'n'}</text>
            </g>
          ))}
        </g>
      )}
      <g ref={layerRef} aria-hidden="true">
        {Array.from({ length: dotCount }, (_, i) => (
          <circle key={`${level}-${i}`} r={level === 'nucleus' ? 6 : level === 'atom' ? 2 : level === 'transistor' ? 3.4 : 3}
            className="zoom-electron"
            style={level === 'nucleus' ? { fill: QUARK_COLORS[i % 3] } : undefined} />
        ))}
      </g>
      <text x="60" y="30" className="circuit-label">{SCALES.find((sc) => sc.id === level)?.size}</text>
    </svg>
  )
}

export default function ScaleDive({ reduceMotion = false }) {
  const [level, setLevel] = useState(0)
  const [paused, setPaused] = useState(false)
  const [diving, setDiving] = useState(false)
  const info = SCALES[level]

  useEffect(() => {
    if (!diving) return undefined
    const id = setInterval(() => {
      setLevel((l) => {
        if (l >= SCALES.length - 1) { setDiving(false); return l }
        return l + 1
      })
    }, 3200)
    return () => clearInterval(id)
  }, [diving])

  return (
    <section className="chip-die-card semi-card">
      <div className="chip-panel-heading"><div><p className="eyebrow">SCALE DIVE · 1 CM → 10⁻³⁵ M</p><h2>{info.title}</h2></div>
        <div className="chip-mode-toggle">
          <button className={`chip-mode ${diving ? 'active' : ''}`} onClick={() => setDiving((d) => !d)}>{diving ? 'stop' : 'dive ▸'}</button>
          <button className={`chip-mode ${paused || reduceMotion ? 'active' : ''}`} onClick={() => setPaused((p) => !p)}>{paused || reduceMotion ? '▶' : '⏸'}</button>
        </div>
      </div>
      <DiveStage level={info.id} paused={paused || reduceMotion} />
      <div className="dive-scale-row">
        <input type="range" min="0" max={SCALES.length - 1} step="1" value={level} aria-label="Scale level"
          onChange={(event) => { setDiving(false); setLevel(Number(event.target.value)) }} />
        <div className="dive-scale-labels">
          {SCALES.map((sc, i) => (
            <button key={sc.id} className={`dive-scale-label ${level === i ? 'active' : ''}`} onClick={() => { setDiving(false); setLevel(i) }}>{sc.size}</button>
          ))}
        </div>
      </div>
      <p className="circuit-honest-note">{info.caption}</p>
      <div className="dive-explainer">
        <div className="dive-expl-block"><p className="eyebrow">THE MEASURE</p><p>{info.measure}</p></div>
        <div className="dive-expl-block"><p className="eyebrow">THE SYMBOLS</p><p>{info.symbols}</p></div>
      </div>
    </section>
  )
}
