import { useState } from 'react'

const W = { stroke: '#cfe3cf', strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const ACC = '#8AE600'
const DIM = '#4d5a4d'
const LBL = { fontSize: 10.5, fill: '#9fb59f', fontFamily: "'Consolas','SF Mono',monospace" }
const SYM = { fontSize: 13, fill: ACC, fontStyle: 'italic', fontFamily: 'Georgia,serif' }
const DOT = { fill: ACC }
const CW = { stroke: DIM, strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' }

const ZIG = 'M72 70 L80 54 L88 86 L96 54 L104 86 L112 54 L120 86 L128 54 L136 86 L144 54 L152 86 L160 54 L168 86 L176 54 L184 86 L192 70'

function Arrow ({ x, y, dir, label }) {
  const ends = { l: 'M0 0 l7 -4 M0 0 l7 4', r: 'M0 0 l-7 -4 M0 0 l-7 4', u: 'M0 0 l-4 7 M0 0 l4 7', d: 'M0 0 l-4 -7 M0 0 l4 -7' }
  return (
    <g>
      <path d={ends[dir]} transform={`translate(${x} ${y})`} stroke={ACC} strokeWidth={2} fill="none" />
      {label && <text x={x + (dir === 'r' ? 8 : dir === 'l' ? -8 : 4)} y={y + (dir === 'd' ? 14 : dir === 'u' ? -6 : 4)} {...SYM}>{label}</text>}
    </g>
  )
}

const SLIDES = [
  {
    id: 'resistor', group: 'SYMBOL', title: 'Resistor · R',
    cap: 'Opposes current and drops voltage. The zigzag is the ANSI form; datasheets and IEC schematics often draw a plain rectangle instead — same component.',
    el: (
      <>
        <path d={`M30 70 H72 ${ZIG.slice(7)} H230`} {...W} />
        <text x={132} y={40} textAnchor="middle" {...SYM}>R</text>
      </>
    )
  },
  {
    id: 'battery', group: 'SYMBOL', title: 'Battery / Cell · ε',
    cap: 'Supplies energy at EMF ε. The long plate is the positive terminal, the short plate is negative — read the asymmetry, not the order drawn.',
    el: (
      <>
        <path d="M30 70 H96" {...W} />
        <path d="M160 70 H230" {...W} />
        <line x1={100} y1={58} x2={100} y2={82} {...W} strokeWidth={3} />
        <line x1={112} y1={42} x2={112} y2={98} {...W} strokeWidth={1.6} />
        <line x1={124} y1={58} x2={124} y2={82} {...W} strokeWidth={3} />
        <line x1={136} y1={42} x2={136} y2={98} {...W} strokeWidth={1.6} />
        <line x1={148} y1={58} x2={148} y2={82} {...W} strokeWidth={3} />
        <line x1={160} y1={42} x2={160} y2={98} {...W} strokeWidth={1.6} />
        <text x={168} y={48} {...SYM}>+</text>
        <text x={92} y={48} {...SYM}>−</text>
        <text x={130} y={122} textAnchor="middle" {...SYM}>ε</text>
      </>
    )
  },
  {
    id: 'switch', group: 'SYMBOL', title: 'Switch · S (open & closed)',
    cap: 'A breakable link. Open — the gap blocks all current. Closed — it behaves as an ideal wire.',
    el: (
      <>
        <path d="M20 50 H56" {...W} /><circle cx={60} cy={50} r={3.2} {...DOT} />
        <line x1={60} y1={50} x2={112} y2={34} {...W} />
        <circle cx={116} cy={50} r={3.2} {...DOT} /><path d="M120 50 H152" {...W} />
        <text x={86} y={96} textAnchor="middle" {...LBL}>open</text>
        <path d="M172 50 H208" {...W} /><circle cx={212} cy={50} r={3.2} {...DOT} />
        <line x1={212} y1={50} x2={264} y2={50} {...W} />
        <circle cx={268} cy={50} r={3.2} {...DOT} /><path d="M268 50 H300" {...W} transform="translate(-52 0)" />
        <text x={240} y={96} textAnchor="middle" {...LBL}>closed</text>
        <text x={160} y={28} textAnchor="middle" {...SYM}>S</text>
      </>
    )
  },
  {
    id: 'node', group: 'SYMBOL', title: 'Node / Junction',
    cap: 'Any point where two or more elements join — one shared voltage. Crossing wires join only where a dot is drawn.',
    el: (
      <>
        {[0, 60, 120, 180, 240].map((a) => {
          const r = (a * Math.PI) / 180
          return (
            <g key={a}>
              <line x1={130} y1={70} x2={130 + 52 * Math.cos(r - Math.PI / 2)} y2={70 + 52 * Math.sin(r - Math.PI / 2)} {...W} />
              <rect x={130 + 52 * Math.cos(r - Math.PI / 2) - 9} y={70 + 52 * Math.sin(r - Math.PI / 2) - 9} width={18} height={18} rx={2} fill="rgba(255,140,60,.18)" stroke="#c07a3a" strokeWidth={1.4} />
            </g>
          )
        })}
        <circle cx={130} cy={70} r={5} {...DOT} />
        <text x={130} y={140} textAnchor="middle" {...LBL}>one node · five elements</text>
      </>
    )
  },
  {
    id: 'simple', group: 'CIRCUIT TYPE', title: 'Simple circuit',
    cap: 'The minimum working circuit — source, load, one loop. One loop means one current I everywhere; the battery EMF is spent entirely across R.',
    el: (
      <>
        <path d="M62 34 H98 L106 22 L114 46 L122 22 L130 46 L138 22 L146 46 L154 22 L162 46 L170 34 H198 V104 H142" {...W} />
        <path d="M118 104 H62 V34" {...W} />
        <line x1={122} y1={96} x2={122} y2={112} {...W} strokeWidth={3} />
        <line x1={134} y1={88} x2={134} y2={120} {...W} strokeWidth={1.6} />
        <text x={144} y={122} {...SYM}>+</text>
        <Arrow x={44} y={70} dir="u" label="I" />
        <text x={134} y={16} textAnchor="middle" {...SYM}>R</text>
        <text x={128} y={136} textAnchor="middle" {...SYM}>ε</text>
      </>
    )
  },
  {
    id: 'closed', group: 'CIRCUIT TYPE', title: 'Closed circuit',
    cap: 'A continuous path — the switch is shut, so current flows. ' + '"Closed" refers to the path, not the switch' + "'s appearance.",
    el: (
      <>
        <path d="M62 34 H96 M122 34 H198 V104 H142" {...W} />
        <circle cx={96} cy={34} r={3} {...DOT} />
        <line x1={96} y1={34} x2={122} y2={34} {...W} />
        <circle cx={122} cy={34} r={3} {...DOT} />
        <path d="M118 104 H62 V34" {...W} />
        <line x1={122} y1={96} x2={122} y2={112} {...W} strokeWidth={3} />
        <line x1={134} y1={88} x2={134} y2={120} {...W} strokeWidth={1.6} />
        <path d="M198 34 V42 L190 54 L206 66 L190 78 L198 86 V104" {...W} />
        <text x={216} y={70} {...SYM}>R</text>
        <Arrow x={44} y={70} dir="u" label="I" />
        <text x={109} y={16} textAnchor="middle" {...SYM}>S</text>
      </>
    )
  },
  {
    id: 'open', group: 'CIRCUIT TYPE', title: 'Open circuit',
    cap: 'A gap in the path — open switch, broken wire, burnt element. Voltage can still stand across the gap, but I = 0 everywhere.',
    el: (
      <>
        <path d="M62 34 H96 M122 34 H198 V104 H142" {...W} />
        <circle cx={96} cy={34} r={3} {...DOT} />
        <line x1={96} y1={34} x2={118} y2={20} {...W} />
        <circle cx={122} cy={34} r={3} {...DOT} />
        <path d="M118 104 H62 V34" {...W} />
        <line x1={122} y1={96} x2={122} y2={112} {...W} strokeWidth={3} />
        <line x1={134} y1={88} x2={134} y2={120} {...W} strokeWidth={1.6} />
        <path d="M198 34 V42 L190 54 L206 66 L190 78 L198 86 V104" {...W} />
        <text x={216} y={70} {...SYM}>R</text>
        <text x={44} y={70} {...SYM}>I = 0</text>
        <text x={109} y={16} textAnchor="middle" {...SYM}>S</text>
      </>
    )
  },
  {
    id: 'short', group: 'CIRCUIT TYPE', title: 'Short circuit',
    cap: 'An unintended zero-resistance path in parallel with a component — current takes it wholesale. The resistor keeps its connections but loses its current.',
    el: (
      <>
        <path d="M62 34 H198 M62 34 V104 H122" {...W} />
        <line x1={122} y1={96} x2={122} y2={112} {...W} strokeWidth={3} />
        <line x1={134} y1={88} x2={134} y2={120} {...W} strokeWidth={1.6} />
        <path d="M138 104 H198 V34" {...W} />
        <path d="M198 34 V46 L190 62 L206 78 L198 94 V104" {...CW} />
        <text x={214} y={74} {...SYM} fill={DIM}>R</text>
        <path d="M198 34 H234 V104 H198" {...W} stroke={ACC} />
        <Arrow x={234} y={70} dir="d" />
        <text x={246} y={74} {...SYM}>I</text>
        <text x={128} y={136} textAnchor="middle" {...SYM}>ε</text>
      </>
    )
  },
  {
    id: 'bypass', group: 'CIRCUIT TYPE', title: 'Shorted component',
    cap: 'Closing a switch wired across R₂ reroutes all current through the switch — R₂ is bypassed, and total circuit current rises.',
    el: (
      <>
        <path d="M62 34 H90 L98 22 L106 46 L114 22 L122 46 L130 22 L138 46 L146 22 L154 34 H198" {...W} />
        <path d="M198 34 V52" {...W} /><circle cx={198} cy={56} r={3} {...DOT} />
        <text x={206} y={34} {...LBL}>N</text>
        <path d="M198 60 V74 L192 84 L204 94 L198 104 V104" {...CW} />
        <text x={214} y={90} {...SYM} fill={DIM}>R₂</text>
        <path d="M198 34 H230 V56" {...W} /><circle cx={230} cy={60} r={3} {...DOT} />
        <line x1={230} y1={64} x2={230} y2={88} {...W} stroke={ACC} />
        <circle cx={230} cy={92} r={3} {...DOT} />
        <path d="M230 96 V104 H114" {...W} />
        <text x={240} y={80} {...SYM}>S</text>
        <Arrow x={44} y={70} dir="u" label="I" />
        <line x1={98} y1={96} x2={98} y2={112} {...W} strokeWidth={3} />
        <line x1={110} y1={88} x2={110} y2={120} {...W} strokeWidth={1.6} />
        <path d="M98 104 H62 V34" {...W} />
        <text x={122} y={24} textAnchor="middle" {...SYM}>R₁</text>
      </>
    )
  }
]

export default function CircuitDiagrams () {
  const [idx, setIdx] = useState(0)
  const slide = SLIDES[idx]
  const go = (d) => setIdx((i) => (i + d + SLIDES.length) % SLIDES.length)
  return (
    <div className="card diagram-card">
      <div className="diagram-head">
        <div>
          <span className="eyebrow">CIRCUIT DIAGRAMS</span>
          <div className="diagram-title">
            <span className="diagram-group">{slide.group}</span> {slide.title}
          </div>
        </div>
        <div className="diagram-nav">
          <button className="chip" onClick={() => go(-1)} aria-label="previous diagram">‹</button>
          <span className="diagram-count">{idx + 1} / {SLIDES.length}</span>
          <button className="chip" onClick={() => go(1)} aria-label="next diagram">›</button>
        </div>
      </div>
      <svg viewBox="0 0 280 150" className="diagram-view" role="img" aria-label={slide.title}>
        {slide.el}
      </svg>
      <div className="diagram-cap">{slide.cap}</div>
      <div className="diagram-dots">
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            className={`diagram-dot${i === idx ? ' on' : ''}`}
            onClick={() => setIdx(i)}
            aria-label={`slide ${i + 1}: ${s.title}`}
          />
        ))}
      </div>
    </div>
  )
}
