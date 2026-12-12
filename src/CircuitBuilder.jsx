import { useEffect, useMemo, useRef, useState } from 'react'
import CircuitSchematic from './CircuitSchematic.jsx'
import CircuitSketcher from './CircuitSketcher.jsx'
import { collectLeaves, leafLabels, netGroup, netInput, resistorLeaf, solverLine, solverLineToTree } from './circuitNet.js'

function updateTree(node, id, fn) {
  if (node.id === id) return fn(node)
  if (node.kind === 'resistor') return node
  return { ...node, children: node.children.map((child) => updateTree(child, id, fn)) }
}

// Remove a node; prune groups that become empty (except the root, which stays blank).
function removeNode(node, id, isRoot = true) {
  if (node.kind === 'resistor') return node
  const children = node.children
    .filter((child) => child.id !== id)
    .map((child) => removeNode(child, id, false))
    .filter(Boolean)
  if (!isRoot && children.length === 0) return null
  return { ...node, children }
}

function GroupEditor({ node, labels, valuesById, setValue, apply, depth = 0 }) {
  if (node.kind === 'resistor') {
    const label = labels.get(node)
    return (
      <span className="cb-leaf">
        <span className="cb-leaf-name">{label}</span>
        <input
          value={valuesById[node.id] || ''}
          onChange={(event) => setValue(node.id, event.target.value)}
          placeholder="Ω or 2*R0"
          aria-label={`${label} value`}
        />
        <button type="button" className="cb-remove" onClick={() => apply((tree) => removeNode(tree, node.id))} aria-label={`Remove ${label}`}>×</button>
      </span>
    )
  }
  const other = node.kind === 'series' ? 'parallel' : 'series'
  return (
    <div className={`cb-group ${node.kind}`} style={{ marginLeft: depth ? 14 : 0 }}>
      <div className="cb-group-head">
        <span className={`cb-group-tag ${node.kind}`}>{node.kind === 'series' ? 'SERIES (+)' : 'PARALLEL (||)'}</span>
        <button type="button" onClick={() => apply((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, resistorLeaf()] })))}>+ resistor</button>
        <button type="button" onClick={() => apply((tree) => updateTree(tree, node.id, (g) => ({ ...g, children: [...g.children, netGroup(other, [resistorLeaf()])] })))}>+ {other} section</button>
        {depth > 0 && <button type="button" className="cb-remove" onClick={() => apply((tree) => removeNode(tree, node.id))} aria-label="Remove this section">×</button>}
      </div>
      {node.children.map((child) => <GroupEditor key={child.id} node={child} labels={labels} valuesById={valuesById} setValue={setValue} apply={apply} depth={depth + 1} />)}
      {!node.children.length && <p className="cb-empty">Empty — add a resistor, or nest a {other} section inside.</p>}
    </div>
  )
}

export default function CircuitBuilder({ onApply, onExtractImage }) {
  const [tree, setTree] = useState(() => netGroup('series', []))
  const [valuesById, setValuesById] = useState({})
  const [supplyKind, setSupplyKind] = useState('none')
  const [supplyValue, setSupplyValue] = useState('')
  const [supplyElement, setSupplyElement] = useState('R1')
  const [findKind, setFindKind] = useState('none')
  const [findElement, setFindElement] = useState('R1')
  const [lineDraft, setLineDraft] = useState('')
  const [extras, setExtras] = useState([])
  const [importing, setImporting] = useState(false)
  const [importNote, setImportNote] = useState('')
  const [sketchOpen, setSketchOpen] = useState(false)
  const imageRef = useRef(null)
  const importAbortRef = useRef(null)
  useEffect(() => () => importAbortRef.current?.abort(), [])

  const apply = (fn) => setTree((current) => fn(current))
  const setValue = (id, value) => setValuesById((current) => ({ ...current, [id]: value }))

  const labels = useMemo(() => {
    const map = new Map()
    collectLeaves(tree).forEach((leaf, index) => map.set(leaf, `R${index + 1}`))
    return map
  }, [tree])
  const labelList = leafLabels(tree)

  // Translate id-keyed values to the label-keyed map solverLine/schematic expect.
  // Id-keyed state keeps each value glued to its resistor when labels renumber.
  const values = useMemo(() => {
    const map = {}
    collectLeaves(tree).forEach((leaf, index) => {
      const raw = valuesById[leaf.id]
      if (raw && raw.trim()) map[`R${index + 1}`] = raw
    })
    return map
  }, [tree, valuesById])

  // Fall back when the picked element no longer exists in the circuit.
  const safeSupplyElement = labelList.includes(supplyElement) ? supplyElement : labelList[0]
  const safeFindElement = labelList.includes(findElement) ? findElement : labelList[0]

  const baseLine = solverLine(tree, {
    values,
    supply: supplyKind === 'none' || !supplyValue.trim() ? null : { kind: supplyKind, element: safeSupplyElement, value: supplyValue },
    find: findKind === 'none' ? null : { symbol: findKind, element: safeFindElement },
  })
  const line = baseLine ? [baseLine, ...extras].join(', ') : ''

  function applyParsedLine(text) {
    const parsed = solverLineToTree(text)
    setTree(parsed.tree)
    setValuesById(parsed.valuesById)
    setExtras(parsed.extras)
    setSupplyKind(parsed.supply?.kind || 'none')
    setSupplyValue(parsed.supply?.value || '')
    if (parsed.supply?.element) setSupplyElement(parsed.supply.element)
    setFindKind(parsed.find?.symbol || 'none')
    if (parsed.find?.element) setFindElement(parsed.find.element)
  }

  function importLine() {
    try {
      applyParsedLine(lineDraft)
      setImportNote('Line loaded into the builder — check the diagram below.')
    } catch (importError) {
      setImportNote(importError.message)
    }
  }

  async function runImport(file, hint = '') {
    setImporting(true)
    setImportNote('')
    const controller = new AbortController()
    importAbortRef.current = controller
    try {
      const text = await onExtractImage(file, setImportNote, controller.signal, hint)
      try {
        applyParsedLine(text)
        setImportNote(`Diagram read into the builder: "${text}" — check the topology before solving.`)
        return true
      } catch {
        setLineDraft(text)
        setImportNote(`The model returned "${text}" — edit the line above if needed, then press Load line.`)
        return false
      }
    } catch (importError) {
      setImportNote(importError.name === 'AbortError' ? 'Stopped — the diagram import was cancelled.' : importError.message)
      return false
    } finally {
      importAbortRef.current = null
      setImporting(false)
    }
  }

  async function importImage(fileList) {
    const file = [...(fileList || [])].find((item) => item.type.startsWith('image/'))
    if (!file || !onExtractImage) return
    await runImport(file)
  }

  async function convertSketch(file) {
    const done = await runImport(file, 'The drawing is a hand-drawn sketch: zigzag shapes are resistors and the long/short plate pair is the battery or supply.')
    if (done) setSketchOpen(false)
  }

  return (
    <section className="circuit-builder">
      <div className="cb-head">
        <p className="eyebrow">BUILD THE CIRCUIT</p>
        <h3>Piece the network together</h3>
        <p>Pick the outer loop type, then add resistors or nested sections with the buttons on each part. The schematic and solver line write themselves as you go.</p>
      </div>
      <div className="cb-import">
        <input ref={imageRef} type="file" accept="image/*" hidden onChange={(event) => { importImage(event.target.files); event.target.value = '' }} />
        <button className="button button-subtle" type="button" onClick={() => imageRef.current?.click()} disabled={importing || !onExtractImage}>{importing && !sketchOpen ? 'Reading diagram…' : 'Import from picture'}</button>
        <button className="button button-subtle" type="button" onClick={() => setSketchOpen((open) => !open)} disabled={importing || !onExtractImage} aria-expanded={sketchOpen}>{sketchOpen ? 'Hide sketch pad' : 'Sketch it'}</button>
        {importing && !sketchOpen && <button className="button button-subtle solver-stop" type="button" onClick={() => importAbortRef.current?.abort()}>Stop</button>}
        <input value={lineDraft} onChange={(event) => setLineDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') importLine() }} placeholder="…or paste a solver line: net = R1 || (R2 + R3), V = 12" aria-label="Solver line to import" />
        <button className="button button-subtle" type="button" onClick={importLine} disabled={!lineDraft.trim()}>Load line</button>
      </div>
      {sketchOpen && <CircuitSketcher onConvert={convertSketch} busy={importing} onStop={() => importAbortRef.current?.abort()} />}
      {importNote && <p className="cb-import-note" aria-live="polite">{importNote}</p>}
      <CircuitSchematic tree={tree} values={values} loop emf={supplyKind === 'V' && supplyValue.trim() ? supplyValue.trim() : ''} />
      <p className="cb-expression"><span>Topology</span><code>net = {netInput(tree) || '…'}</code></p>
      <div className="cb-root-kind" role="group" aria-label="Outer loop type">
        <span className="cb-root-label">Outer loop</span>
        <button type="button" className={tree.kind === 'series' ? 'active' : ''} onClick={() => apply((current) => ({ ...current, kind: 'series' }))}>Series (+)</button>
        <button type="button" className={tree.kind === 'parallel' ? 'active' : ''} onClick={() => apply((current) => ({ ...current, kind: 'parallel' }))}>Parallel (||)</button>
        <button type="button" className="cb-reset" onClick={() => { apply((current) => ({ ...current, children: [] })); setValuesById({}) }}>Clear</button>
      </div>
      <GroupEditor node={tree} labels={labels} valuesById={valuesById} setValue={setValue} apply={apply} />
      <div className="cb-supply">
        <label>Given</label>
        <select value={supplyKind} onChange={(event) => setSupplyKind(event.target.value)} aria-label="Given quantity">
          <option value="none">none</option><option value="V">V (supply voltage)</option><option value="I">I (total current)</option><option value="P">P on an element (power reference)</option>
        </select>
        {supplyKind === 'P' && <select value={safeSupplyElement} onChange={(event) => setSupplyElement(event.target.value)} aria-label="Element for the power reference">{labelList.map((label) => <option key={label} value={label}>{label}</option>)}</select>}
        {supplyKind !== 'none' && <input value={supplyValue} onChange={(event) => setSupplyValue(event.target.value)} placeholder={supplyKind === 'P' ? 'P0' : '12 or V0'} aria-label="Given value" />}
      </div>
      <div className="cb-supply">
        <label>Find</label>
        <select value={findKind} onChange={(event) => setFindKind(event.target.value)} aria-label="Quantity to find">
          <option value="none">equivalent resistance</option><option value="Req">Req explicitly</option><option value="Itotal">I total</option><option value="Ptotal">P total</option><option value="P">P on element</option><option value="I">I through element</option><option value="V">V across element</option>
        </select>
        {['P', 'I', 'V'].includes(findKind) && <select value={safeFindElement} onChange={(event) => setFindElement(event.target.value)} aria-label="Element to find">{labelList.map((label) => <option key={label} value={label}>{label}</option>)}</select>}
      </div>
      <div className="cb-footer">
        <code className="cb-line" aria-live="polite">{line || 'Add at least two resistors to build the solver line.'}</code>
        <button className="button button-primary" type="button" disabled={!line} onClick={() => onApply(line)}>Solve this circuit</button>
      </div>
      {collectLeaves(tree).length < 2 && <p className="cb-note">Two or more resistors are needed — a lone resistor is just Ohm's Law.</p>}
    </section>
  )
}
