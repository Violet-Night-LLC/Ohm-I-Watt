import { useMemo, useState } from 'react'
import { collectLeaves, leafLabels, netGroup, netInput, resistorLeaf, solverLine } from './circuitNet.js'

const LEAF_W = 86
const LEAF_H = 46
const GAP = 24
const RAIL = 32
const PAD = 18

function measure(node) {
  if (node.kind === 'resistor') return { w: LEAF_W, h: LEAF_H }
  if (!node.children.length) return { w: 20, h: 20 }
  const sizes = node.children.map(measure)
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

function renderNode(node, x, yMid, labels, out) {
  const { w, h } = measure(node)
  if (node.kind === 'resistor') {
    const label = labels.get(node.id)
    out.push(
      <g key={node.id}>
        <line x1={x} y1={yMid} x2={x + 14} y2={yMid} className="cb-wire" />
        <Zigzag x={x + 14} y={yMid} />
        <line x1={x + w - 14} y1={yMid} x2={x + w} y2={yMid} className="cb-wire" />
        <text x={x + w / 2} y={yMid - 14} className="cb-label" textAnchor="middle">{label}</text>
      </g>,
    )
    return
  }
  if (node.kind === 'series') {
    let cursor = x
    node.children.forEach((child, index) => {
      const size = measure(child)
      renderNode(child, cursor, yMid, labels, out)
      cursor += size.w
      if (index < node.children.length - 1) {
        out.push(<line key={`${node.id}-w${index}`} x1={cursor} y1={yMid} x2={cursor + GAP} y2={yMid} className="cb-wire" />)
        cursor += GAP
      }
    })
    return
  }
  // parallel: left/right rails, children stacked as branches
  const leftRail = x + RAIL / 2
  const rightRail = x + w - RAIL / 2
  let cursor = yMid - h / 2
  const mids = []
  node.children.forEach((child, index) => {
    const size = measure(child)
    const childMid = cursor + size.h / 2
    mids.push(childMid)
    const childX = leftRail + (rightRail - leftRail - size.w) / 2
    out.push(<line key={`${node.id}-l${index}`} x1={leftRail} y1={childMid} x2={childX} y2={childMid} className="cb-wire" />)
    renderNode(child, childX, childMid, labels, out)
    out.push(<line key={`${node.id}-r${index}`} x1={childX + size.w} y1={childMid} x2={rightRail} y2={childMid} className="cb-wire" />)
    cursor += size.h + GAP
  })
  if (mids.length) {
    out.push(
      <line key={`${node.id}-railL`} x1={leftRail} y1={mids[0]} x2={leftRail} y2={mids[mids.length - 1]} className="cb-wire" />,
      <line key={`${node.id}-railR`} x1={rightRail} y1={mids[0]} x2={rightRail} y2={mids[mids.length - 1]} className="cb-wire" />,
      <line key={`${node.id}-in`} x1={x} y1={yMid} x2={leftRail} y2={yMid} className="cb-wire" />,
      <line key={`${node.id}-out`} x1={rightRail} y1={yMid} x2={x + w} y2={yMid} className="cb-wire" />,
    )
  }
}

function updateTree(node, id, fn) {
  if (node.id === id) return fn(node)
  if (node.kind === 'resistor') return node
  return { ...node, children: node.children.map((child) => updateTree(child, id, fn)) }
}

function removeNode(node, id) {
  if (node.kind === 'resistor') return node
  return { ...node, children: node.children.filter((child) => child.id !== id).map((child) => removeNode(child, id)) }
}

function GroupEditor({ node, labels, values, onValues, onChange, depth = 0 }) {
  if (node.kind === 'resistor') {
    const label = labels.get(node.id)
    return (
      <div className="cb-leaf">
        <span className="cb-leaf-name">{label}</span>
        <input value={values[label] || ''} onChange={(event) => onValues({ ...values, [label]: event.target.value })} placeholder="Ω or 2*R0" aria-label={`${label} value`} />
        <button type="button" className="cb-remove" onClick={() => onChange((tree) => removeNode(tree, node.id))} aria-label={`Remove ${label}`}>×</button>
      </div>
    )
  }
  return (
    <div className={`cb-group ${node.kind}`} style={{ marginLeft: depth ? 14 : 0 }}>
      <div className="cb-group-head">
        <span className={`cb-group-tag ${node.kind}`}>{node.kind === 'series' ? 'SERIES (+)' : 'PARALLEL (||)'}</span>
        <button type="button" onClick={() => onChange((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, resistorLeaf()] })))}>+ resistor</button>
        <button type="button" onClick={() => onChange((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, netGroup(node.kind === 'series' ? 'parallel' : 'series', [resistorLeaf(), resistorLeaf()])] })))}>+ {node.kind === 'series' ? 'parallel' : 'series'} group</button>
        {depth > 0 && <button type="button" className="cb-remove" onClick={() => onChange((tree) => removeNode(tree, node.id))} aria-label="Remove this group">×</button>}
      </div>
      {node.children.map((child) => <GroupEditor key={child.id} node={child} labels={labels} values={values} onValues={onValues} onChange={onChange} depth={depth + 1} />)}
      {!node.children.length && <p className="cb-empty">Empty group — add a resistor or remove the group.</p>}
    </div>
  )
}

export default function CircuitBuilder({ onApply }) {
  const [tree, setTree] = useState(() => netGroup('parallel', [resistorLeaf(), resistorLeaf()]))
  const [values, setValues] = useState({})
  const [supplyKind, setSupplyKind] = useState('none')
  const [supplyValue, setSupplyValue] = useState('')
  const [supplyElement, setSupplyElement] = useState('R1')
  const [findKind, setFindKind] = useState('none')
  const [findElement, setFindElement] = useState('R1')

  const labels = useMemo(() => {
    const map = new Map()
    collectLeaves(tree).forEach((leaf, index) => map.set(leaf.id, `R${index + 1}`))
    return map
  }, [tree])
  const labelList = leafLabels(tree)
  const leaves = collectLeaves(tree)

  const schematic = useMemo(() => {
    const size = measure(tree)
    const yMid = PAD + size.h / 2
    const out = []
    renderNode(tree, PAD + 26, yMid, labels, out)
    return { out, w: size.w + 2 * PAD + 52, h: size.h + 2 * PAD + 10, yMid, endX: PAD + 26 + size.w }
  }, [tree, labels])

  const line = solverLine(tree, {
    values,
    supply: supplyKind === 'none' || !supplyValue.trim() ? null : { kind: supplyKind, element: supplyElement, value: supplyValue },
    find: findKind === 'none' ? null : { symbol: findKind, element: findElement },
  })

  return (
    <section className="circuit-builder">
      <div className="cb-head"><p className="eyebrow">BUILD THE CIRCUIT</p><h3>Piece the diagram together instead</h3><p>Group resistors the way the figure wires them — series in a line, parallel as branches. The solver line writes itself; no model guesses your topology.</p></div>
      <svg className="cb-canvas" viewBox={`0 0 ${schematic.w} ${schematic.h}`} role="img" aria-label="Circuit schematic preview">
        <circle cx={PAD + 8} cy={schematic.yMid} r="3.5" className="cb-terminal" />
        <text x={PAD + 8} y={schematic.yMid - 9} className="cb-label" textAnchor="middle">A</text>
        <line x1={PAD + 8} y1={schematic.yMid} x2={PAD + 26} y2={schematic.yMid} className="cb-wire" />
        {schematic.out}
        <line x1={schematic.endX} y1={schematic.yMid} x2={schematic.endX + 18} y2={schematic.yMid} className="cb-wire" />
        <circle cx={schematic.endX + 18} cy={schematic.yMid} r="3.5" className="cb-terminal" />
        <text x={schematic.endX + 18} y={schematic.yMid - 9} className="cb-label" textAnchor="middle">B</text>
      </svg>
      <p className="cb-expression"><span>Topology</span><code>net = {netInput(tree) || '…'}</code></p>
      <GroupEditor node={tree} labels={labels} values={values} onValues={setValues} onChange={setTree} />
      <div className="cb-supply">
        <label>Given</label>
        <select value={supplyKind} onChange={(event) => setSupplyKind(event.target.value)} aria-label="Given quantity">
          <option value="none">none</option><option value="V">V (supply voltage)</option><option value="I">I (total current)</option><option value="P">P on an element (power reference)</option>
        </select>
        {supplyKind === 'P' && <select value={supplyElement} onChange={(event) => setSupplyElement(event.target.value)} aria-label="Element for the power reference">{labelList.map((label) => <option key={label} value={label}>{label}</option>)}</select>}
        {supplyKind !== 'none' && <input value={supplyValue} onChange={(event) => setSupplyValue(event.target.value)} placeholder={supplyKind === 'P' ? 'P0' : '12 or V0'} aria-label="Given value" />}
      </div>
      <div className="cb-supply">
        <label>Find</label>
        <select value={findKind} onChange={(event) => setFindKind(event.target.value)} aria-label="Quantity to find">
          <option value="none">equivalent resistance</option><option value="Req">Req explicitly</option><option value="Itotal">I total</option><option value="Ptotal">P total</option><option value="P">P on element</option><option value="I">I through element</option><option value="V">V across element</option>
        </select>
        {['P', 'I', 'V'].includes(findKind) && <select value={findElement} onChange={(event) => setFindElement(event.target.value)} aria-label="Element to find">{labelList.map((label) => <option key={label} value={label}>{label}</option>)}</select>}
      </div>
      <div className="cb-footer">
        <code className="cb-line" aria-live="polite">{line || 'Add at least two resistors to build the solver line.'}</code>
        <button className="button button-primary" type="button" disabled={!line} onClick={() => onApply(line)}>Load into solver</button>
      </div>
      {leaves.length < 2 && <p className="cb-note">Two or more resistors are needed — a lone resistor is just Ohm's Law.</p>}
    </section>
  )
}
