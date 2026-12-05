import { useMemo } from 'react'
import { collectLeaves } from './circuitNet.js'

// Shared SVG renderer for series/parallel network trees
// ({ kind: 'series'|'parallel', children } / { kind: 'resistor' }).
// Leaf labels follow traversal order: R1, R2, R3, ...

const LEAF_W = 86
const LEAF_H = 46
const GAP = 24
const RAIL = 32
const PAD = 18

export function measureNet(node) {
  if (node.kind === 'resistor') return { w: LEAF_W, h: LEAF_H }
  if (!node.children?.length) return { w: 20, h: 20 }
  const sizes = node.children.map(measureNet)
  if (node.kind === 'series') {
    return { w: sizes.reduce((sum, s) => sum + s.w, 0) + GAP * (sizes.length - 1), h: Math.max(...sizes.map((s) => s.h)) }
  }
  return { w: Math.max(...sizes.map((s) => s.w)) + RAIL * 2, h: sizes.reduce((sum, s) => sum + s.h, 0) + GAP * (sizes.length - 1) }
}

function Zigzag({ x, y, w = 58 }) {
  const points = []
  const step = w / 6
  for (let i = 0; i <= 6; i++) points.push(`${x + i * step},${y + (i % 2 === 0 ? 0 : i === 1 || i === 5 ? -7 : 7)}`)
  return <polyline points={points.join(' ')} className="cb-wire" fill="none" />
}

function renderNode(node, x, yMid, labels, values, out) {
  const { w, h } = measureNet(node)
  if (node.kind === 'resistor') {
    const label = labels.get(node)
    const value = values[label]
    out.push(
      <g key={`n${out.length}`}>
        <line x1={x} y1={yMid} x2={x + 14} y2={yMid} className="cb-wire" />
        <Zigzag x={x + 14} y={yMid} />
        <line x1={x + w - 14} y1={yMid} x2={x + w} y2={yMid} className="cb-wire" />
        <text x={x + w / 2} y={yMid - 13} className="cb-label" textAnchor="middle">{label}</text>
        {value && <text x={x + w / 2} y={yMid + 19} className="cb-value" textAnchor="middle">{value}</text>}
      </g>,
    )
    return
  }
  if (node.kind === 'series') {
    let cursor = x
    node.children.forEach((child, index) => {
      const size = measureNet(child)
      renderNode(child, cursor, yMid, labels, values, out)
      cursor += size.w
      if (index < node.children.length - 1) {
        out.push(<line key={`n${out.length}`} x1={cursor} y1={yMid} x2={cursor + GAP} y2={yMid} className="cb-wire" />)
        cursor += GAP
      }
    })
    return
  }
  const leftRail = x + RAIL / 2
  const rightRail = x + w - RAIL / 2
  let cursor = yMid - h / 2
  const mids = []
  node.children.forEach((child) => {
    const size = measureNet(child)
    const childMid = cursor + size.h / 2
    mids.push(childMid)
    const childX = leftRail + (rightRail - leftRail - size.w) / 2
    out.push(<line key={`n${out.length}`} x1={leftRail} y1={childMid} x2={childX} y2={childMid} className="cb-wire" />)
    renderNode(child, childX, childMid, labels, values, out)
    out.push(<line key={`n${out.length}`} x1={childX + size.w} y1={childMid} x2={rightRail} y2={childMid} className="cb-wire" />)
    cursor += size.h + GAP
  })
  if (mids.length) {
    // Note: keys must be unique — out.push(a,b,c,d) evaluates out.length before
    // pushing, so capture it once and offset each key explicitly.
    const base = out.length
    out.push(
      <line key={`n${base}`} x1={leftRail} y1={mids[0]} x2={leftRail} y2={mids[mids.length - 1]} className="cb-wire" />,
      <line key={`n${base + 1}`} x1={rightRail} y1={mids[0]} x2={rightRail} y2={mids[mids.length - 1]} className="cb-wire" />,
      <line key={`n${base + 2}`} x1={x} y1={yMid} x2={leftRail} y2={yMid} className="cb-wire" />,
      <line key={`n${base + 3}`} x1={rightRail} y1={yMid} x2={x + w} y2={yMid} className="cb-wire" />,
    )
  }
}


const LEG = 30   // horizontal gap from net end to side leg
const TOP = 24   // y of the top rail
const DROP = 18  // stub length from top rail down to the network
const BOTGAP = 34 // space below the network for the bottom rail
const PADX = 26

function LoopFrame({ size, empty, emf }) {
  const leftX = PADX
  const rightX = PADX + size.w + LEG * 2
  const netX = leftX + LEG
  const netTop = TOP + DROP
  const yMid = netTop + size.h / 2
  const bottomY = netTop + size.h + BOTGAP
  const battX = (leftX + rightX) / 2
  return {
    leftX, rightX, netX, netTop, yMid, bottomY, battX,
    w: rightX + PADX,
    h: bottomY + 34,
  }
}

export default function CircuitSchematic({ tree, values = {}, className = '', loop = false, emf = '' }) {
  const schematic = useMemo(() => {
    const labels = new Map()
    const leaves = collectLeaves(tree)
    leaves.forEach((leaf, index) => labels.set(leaf, `R${index + 1}`))
    const empty = leaves.length === 0
    const out = []
    if (!loop) {
      const size = empty ? { w: 170, h: 24 } : measureNet(tree)
      const yMid = PAD + size.h / 2
      if (!empty) renderNode(tree, PAD + 26, yMid, labels, values, out)
      return { out, w: size.w + 2 * PAD + 52, h: size.h + 2 * PAD + 14, yMid, endX: PAD + 26 + size.w, empty }
    }
    const size = empty ? { w: 150, h: 24 } : measureNet(tree)
    const frame = LoopFrame({ size, empty })
    if (!empty) renderNode(tree, frame.netX, frame.yMid, labels, values, out)
    return { ...frame, out, empty }
  }, [tree, values, loop])

  if (loop) {
    const s = schematic
    return (
      <svg className={`cb-canvas ${className}`} viewBox={`0 0 ${s.w} ${s.h}`} role="img" aria-label="Circuit schematic">
        {/* top rail + polarity marks */}
        <line x1={s.leftX} y1={TOP} x2={s.rightX} y2={TOP} className="cb-wire" />
        <text x={s.leftX + 12} y={TOP + 14} className="cb-label">+</text>
        <text x={s.rightX - 12} y={TOP + 14} className="cb-label" textAnchor="end">−</text>
        {/* current arrow on the top rail, flowing + → − */}
        <polygon points={`${s.battX - 34},${TOP - 4} ${s.battX - 22},${TOP} ${s.battX - 34},${TOP + 4}`} className="cb-terminal" />
        <text x={s.battX - 40} y={TOP - 8} className="cb-label" textAnchor="end">I</text>
        {/* side legs */}
        <line x1={s.leftX} y1={TOP} x2={s.leftX} y2={s.bottomY} className="cb-wire" />
        <line x1={s.rightX} y1={TOP} x2={s.rightX} y2={s.bottomY} className="cb-wire" />
        {/* stubs from the top rail down to the network */}
        <line x1={s.netX} y1={TOP} x2={s.netX} y2={s.yMid} className="cb-wire" />
        <line x1={s.netX + (s.rightX - s.leftX - LEG * 2)} y1={TOP} x2={s.netX + (s.rightX - s.leftX - LEG * 2)} y2={s.yMid} className="cb-wire" />
        <circle cx={s.netX} cy={TOP} r="3" className="cb-terminal" />
        <circle cx={s.netX + (s.rightX - s.leftX - LEG * 2)} cy={TOP} r="3" className="cb-terminal" />
        {/* the resistor network */}
        {s.out}
        {s.empty && (
          <>
            <line x1={s.netX} y1={s.yMid} x2={s.netX + (s.rightX - s.leftX - LEG * 2)} y2={s.yMid} className="cb-wire cb-wire-empty" />
            <text x={s.battX} y={s.yMid - 10} className="cb-label" textAnchor="middle">empty circuit</text>
          </>
        )}
        {/* bottom rail interrupted by the battery: long plate = + (left), short = − */}
        <line x1={s.leftX} y1={s.bottomY} x2={s.battX - 8} y2={s.bottomY} className="cb-wire" />
        <line x1={s.battX + 8} y1={s.bottomY} x2={s.rightX} y2={s.bottomY} className="cb-wire" />
        <line x1={s.battX - 4} y1={s.bottomY - 11} x2={s.battX - 4} y2={s.bottomY + 11} className="cb-wire cb-batt-long" />
        <line x1={s.battX + 4} y1={s.bottomY - 5} x2={s.battX + 4} y2={s.bottomY + 5} className="cb-wire cb-batt-short" />
        <text x={s.battX - 14} y={s.bottomY + 3} className="cb-label" textAnchor="end">+</text>
        <text x={s.battX + 14} y={s.bottomY + 3} className="cb-label">−</text>
        <text x={s.battX} y={s.bottomY + 24} className="cb-label" textAnchor="middle">{emf ? `ε = ${emf}` : 'ε'}</text>
      </svg>
    )
  }

  return (
    <svg className={`cb-canvas ${className}`} viewBox={`0 0 ${schematic.w} ${schematic.h}`} role="img" aria-label="Circuit schematic">
      <circle cx={PAD + 8} cy={schematic.yMid} r="3.5" className="cb-terminal" />
      <text x={PAD + 8} y={schematic.yMid - 9} className="cb-label" textAnchor="middle">A</text>
      <line x1={PAD + 8} y1={schematic.yMid} x2={PAD + 26} y2={schematic.yMid} className="cb-wire" />
      {schematic.out}
      {schematic.empty && (
        <>
          <line x1={PAD + 26} y1={schematic.yMid} x2={schematic.endX} y2={schematic.yMid} className="cb-wire cb-wire-empty" />
          <text x={(PAD + 26 + schematic.endX) / 2} y={schematic.yMid - 10} className="cb-label" textAnchor="middle">empty circuit</text>
        </>
      )}
      <line x1={schematic.endX} y1={schematic.yMid} x2={schematic.endX + 18} y2={schematic.yMid} className="cb-wire" />
      <circle cx={schematic.endX + 18} cy={schematic.yMid} r="3.5" className="cb-terminal" />
      <text x={schematic.endX + 18} y={schematic.yMid - 9} className="cb-label" textAnchor="middle">B</text>
    </svg>
  )
}
