import { useMemo, useState } from 'react'
import CircuitSchematic from './CircuitSchematic.jsx'
import { collectLeaves, leafLabels, netGroup, netInput, resistorLeaf, solverLine } from './circuitNet.js'

function updateTree(node, id, fn) {
  if (node.id === id) return fn(node)
  if (node.kind === 'resistor') return node
  return { ...node, children: node.children.map((child) => updateTree(child, id, fn)) }
}

function removeNode(node, id) {
  if (node.kind === 'resistor') return node
  return { ...node, children: node.children.filter((child) => child.id !== id).map((child) => removeNode(child, id)) }
}

function findNode(node, id) {
  if (node.id === id) return node
  if (node.kind === 'resistor') return null
  for (const child of node.children) {
    const found = findNode(child, id)
    if (found) return found
  }
  return null
}

function containsId(node, id) {
  return Boolean(findNode(node, id))
}

function insertBefore(tree, targetId, newNode) {
  if (tree.kind === 'resistor') return tree
  const index = tree.children.findIndex((child) => child.id === targetId)
  if (index >= 0) {
    const children = [...tree.children]
    children.splice(index, 0, newNode)
    return { ...tree, children }
  }
  return { ...tree, children: tree.children.map((child) => insertBefore(child, targetId, newNode)) }
}

function paletteNode(kind) {
  if (kind === 'resistor') return resistorLeaf()
  return netGroup(kind, [resistorLeaf(), resistorLeaf()])
}

const PALETTE = [
  ['resistor', 'Resistor', '▭ zigzag — a single R'],
  ['series', 'Series group', 'elements sharing one current, in a line'],
  ['parallel', 'Parallel group', 'branches across the same two nodes'],
]

function GroupEditor({ node, labels, values, onValues, onChange, dragOver, setDragOver, onDrop, onDragNode, depth = 0 }) {
  if (node.kind === 'resistor') {
    const label = labels.get(node)
    return (
      <div
        className={`cb-leaf ${dragOver === node.id ? 'cb-drop-target' : ''}`}
        draggable
        onDragStart={(event) => onDragNode(event, node.id)}
        onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragOver(node.id) }}
        onDragLeave={() => setDragOver((current) => (current === node.id ? null : current))}
        onDrop={(event) => onDrop(event, node.id, 'before')}
      >
        <span className="cb-leaf-name" title="Drag to move or reorder">{label}</span>
        <input value={values[label] || ''} onChange={(event) => onValues({ ...values, [label]: event.target.value })} placeholder="Ω or 2*R0" aria-label={`${label} value`} />
        <button type="button" className="cb-remove" onClick={() => onChange((tree) => removeNode(tree, node.id))} aria-label={`Remove ${label}`}>×</button>
      </div>
    )
  }
  return (
    <div
      className={`cb-group ${node.kind} ${dragOver === node.id ? 'cb-drop-target' : ''}`}
      style={{ marginLeft: depth ? 14 : 0 }}
      draggable={depth > 0}
      onDragStart={(event) => { event.stopPropagation(); onDragNode(event, node.id) }}
      onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragOver(node.id) }}
      onDragLeave={() => setDragOver((current) => (current === node.id ? null : current))}
      onDrop={(event) => onDrop(event, node.id, 'into')}
    >
      <div className="cb-group-head">
        <span className={`cb-group-tag ${node.kind}`} title={depth > 0 ? 'Drag this group into another group' : undefined}>{node.kind === 'series' ? 'SERIES (+)' : 'PARALLEL (||)'}</span>
        <button type="button" onClick={() => onChange((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, resistorLeaf()] })))}>+ resistor</button>
        <button type="button" onClick={() => onChange((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, netGroup(node.kind === 'series' ? 'parallel' : 'series', [resistorLeaf(), resistorLeaf()])] })))}>+ {node.kind === 'series' ? 'parallel' : 'series'} group</button>
        {depth > 0 && <button type="button" className="cb-remove" onClick={() => onChange((tree) => removeNode(tree, node.id))} aria-label="Remove this group">×</button>}
      </div>
      {node.children.map((child) => <GroupEditor key={child.id} node={child} labels={labels} values={values} onValues={onValues} onChange={onChange} dragOver={dragOver} setDragOver={setDragOver} onDrop={onDrop} onDragNode={onDragNode} depth={depth + 1} />)}
      {!node.children.length && <p className="cb-empty">Empty group — drop pieces here or remove the group.</p>}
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
  const [dragOver, setDragOver] = useState(null)

  const labels = useMemo(() => {
    const map = new Map()
    collectLeaves(tree).forEach((leaf, index) => map.set(leaf, `R${index + 1}`))
    return map
  }, [tree])
  const labelList = leafLabels(tree)

  function dragNode(event, id) {
    event.dataTransfer.setData('text/plain', `node:${id}`)
    event.dataTransfer.effectAllowed = 'move'
  }

  function dropOn(event, targetId, placement) {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(null)
    const data = event.dataTransfer.getData('text/plain')
    setTree((current) => {
      if (data.startsWith('palette:')) {
        const node = paletteNode(data.slice(8))
        return placement === 'into'
          ? updateTree(current, targetId, (g) => ({ ...g, children: [...g.children, node] }))
          : insertBefore(current, targetId, node)
      }
      if (!data.startsWith('node:')) return current
      const dragged = findNode(current, data.slice(5))
      // can't drop a group into (or next to something inside) itself
      if (!dragged || dragged.id === targetId || containsId(dragged, targetId)) return current
      const stripped = removeNode(current, dragged.id)
      return placement === 'into'
        ? updateTree(stripped, targetId, (g) => ({ ...g, children: [...g.children, dragged] }))
        : insertBefore(stripped, targetId, dragged)
    })
  }

  function paletteDropData(event, kind) {
    event.dataTransfer.setData('text/plain', `palette:${kind}`)
    event.dataTransfer.effectAllowed = 'copy'
  }

  function paletteClick(kind) {
    setTree((current) => ({ ...current, children: [...current.children, paletteNode(kind)] }))
  }

  const line = solverLine(tree, {
    values,
    supply: supplyKind === 'none' || !supplyValue.trim() ? null : { kind: supplyKind, element: supplyElement, value: supplyValue },
    find: findKind === 'none' ? null : { symbol: findKind, element: findElement },
  })

  return (
    <section className="circuit-builder">
      <div className="cb-head"><p className="eyebrow">BUILD THE CIRCUIT</p><h3>Piece the diagram together instead</h3><p>Drag pieces from the palette into a group — or drag parts you've placed to rearrange them. The solver line writes itself; no model guesses your topology.</p></div>
      <CircuitSchematic tree={tree} values={values} />
      <p className="cb-expression"><span>Topology</span><code>net = {netInput(tree) || '…'}</code></p>
      <div className="cb-palette" role="toolbar" aria-label="Circuit pieces — drag into a group or click to append">
        {PALETTE.map(([kind, label, hint]) => (
          <button key={kind} type="button" className={`cb-palette-item ${kind}`} draggable onDragStart={(event) => paletteDropData(event, kind)} onClick={() => paletteClick(kind)} title={`${hint}. Click to append to the outer group, or drag into a group.`}>
            <span className="cb-palette-swatch" aria-hidden="true">{kind === 'resistor' ? '▭' : kind === 'series' ? '—▭▭—' : '╫'}</span>{label}
          </button>
        ))}
      </div>
      <GroupEditor node={tree} labels={labels} values={values} onValues={setValues} onChange={setTree} dragOver={dragOver} setDragOver={setDragOver} onDrop={dropOn} onDragNode={dragNode} />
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
      {collectLeaves(tree).length < 2 && <p className="cb-note">Two or more resistors are needed — a lone resistor is just Ohm's Law.</p>}
    </section>
  )
}
