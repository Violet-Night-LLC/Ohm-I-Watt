// Pure helpers for the circuit constructor: a series/parallel network is a
// tree of { kind: 'series' | 'parallel', children: [...] } groups and
// { kind: 'resistor', id } leaves. The tree renders to the solver's
// net = expression and a full solver input line — deterministically.

export function resistorLeaf() {
  return { kind: 'resistor', id: crypto.randomUUID() }
}

export function netGroup(kind, children = []) {
  return { kind, id: crypto.randomUUID(), children }
}

// Ordered leaf labels in drawing order: R1, R2, R3, ...
export function collectLeaves(node, out = []) {
  if (!node) return out
  if (node.kind === 'resistor') out.push(node)
  else node.children.forEach((child) => collectLeaves(child, out))
  return out
}

export function leafLabels(node) {
  return collectLeaves(node).map((_, index) => `R${index + 1}`)
}

function labelMap(node) {
  const map = new Map()
  collectLeaves(node).forEach((leaf, index) => map.set(leaf.id, `R${index + 1}`))
  return map
}

// Render the tree to solver syntax: R1 || (R2 + R3)
export function netExpression(node, labels = labelMap(node)) {
  if (!node) return ''
  if (node.kind === 'resistor') return labels.get(node.id) || 'R?'
  const joiner = node.kind === 'series' ? ' + ' : ' || '
  const inner = node.children.map((child) => netExpression(child, labels)).filter(Boolean).join(joiner)
  if (node.children.length === 1) return inner // a lone child needs no parens
  return inner ? `(${inner})` : ''
}

// Flattened top-level expression without redundant outer parens.
export function netInput(node) {
  const expression = netExpression(node)
  return expression.startsWith('(') ? expression.slice(1, -1) : expression
}

// Build the complete solver line from tree + values + supply + find target.
// values: { R1: '10', R2: '2*R0', ... } — blank falls back to the bare symbol.
// supply: { kind: 'V' | 'I' | 'P', element: 'R2' (for P), value: '12' | 'V0' }
// find: { symbol: 'Req' | 'Itotal' | 'Ptotal' | 'P' | 'I' | 'V', element: 'R3' }
export function solverLine(node, { values = {}, supply = null, find = null } = {}) {
  const labels = leafLabels(node)
  if (labels.length < 2) return ''
  const segments = [`net = ${netInput(node)}`]
  labels.forEach((label) => {
    const value = (values[label] || '').trim()
    segments.push(`${label} = ${value || label}`)
  })
  if (supply?.value?.trim()) {
    if (supply.kind === 'P' && supply.element) segments.push(`P${supply.element.slice(1)} = ${supply.value.trim()}`)
    else segments.push(`${supply.kind} = ${supply.value.trim()}`)
  }
  if (find?.symbol) {
    const target = { Req: 'Req', Itotal: 'Itotal', Ptotal: 'Ptotal' }[find.symbol] || `${find.symbol}${(find.element || '').slice(1)}`
    if (target && !/^P?$/.test(target)) segments.push(`find ${target}`)
  }
  return segments.join(', ')
}

// --- Inverse direction: solver line -> builder tree -------------------------

function tokenizeNet(text) {
  const spaced = String(text)
    .replace(/\|\|/g, ' || ')
    .replace(/([+()=*])/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim()
  return spaced.match(/\|\||=|[A-Za-zβ][A-Za-z0-9_β]*|\d+(?:\.\d+)?|[+()*]/g) || []
}

// Parse a net expression (R1 + (R2 || R3)) into a builder tree.
// Returns { tree, valuesById, nameToId } — valuesById carries inline R1 = 10
// values keyed by the leaf id they belong to; nameToId maps the textual
// resistor names to leaf ids so comma-segment givens can find their leaf.
function parseNetTree(text) {
  const tokens = tokenizeNet(text)
  let pos = 0
  const peek = () => tokens[pos]
  const valuesById = {}
  const nameToId = {}

  function parseFactor() {
    const token = tokens[pos++]
    if (token === undefined) throw new Error('The network expression ends unexpectedly.')
    if (token === '(') {
      const node = parseExpr()
      if (tokens[pos] !== ')') throw new Error('Unbalanced parenthesis in the network expression.')
      pos++
      return node
    }
    const leaf = resistorLeaf()
    if (/^\d/.test(token)) {
      valuesById[leaf.id] = token // a bare number in the net becomes a valued resistor
      return leaf
    }
    if (!/^[A-Za-zβ]/.test(token)) throw new Error(`Unexpected '${token}' in the network expression.`)
    nameToId[token] = leaf.id
    if (peek() === '=') {
      pos++
      let value = ''
      while (pos < tokens.length && ![')', '+', '||', '='].includes(tokens[pos])) value += tokens[pos++]
      if (!value) throw new Error(`Expected a value after '=' for ${token}.`)
      valuesById[leaf.id] = value
    }
    return leaf
  }
  function parseTerm() {
    const parts = [parseFactor()]
    while (peek() === '||') { pos++; parts.push(parseFactor()) }
    return parts.length === 1 ? parts[0] : netGroup('parallel', parts)
  }
  function parseExpr() {
    const parts = [parseTerm()]
    while (peek() === '+') { pos++; parts.push(parseTerm()) }
    return parts.length === 1 ? parts[0] : netGroup('series', parts)
  }
  const tree = parseExpr()
  if (pos < tokens.length) throw new Error('Could not parse the network — check the brackets and symbols.')
  return { tree, valuesById, nameToId }
}

function parseFindTarget(target) {
  if (/^Req$/i.test(target)) return { symbol: 'Req' }
  if (/^Itotal$/i.test(target)) return { symbol: 'Itotal' }
  if (/^Ptotal$/i.test(target)) return { symbol: 'Ptotal' }
  const perElement = target.match(/^([PIV])(\d+)$/i)
  if (perElement) return { symbol: perElement[1].toUpperCase(), element: `R${perElement[2]}` }
  return null
}

// Convert a solver input line back into builder state.
// Returns { tree, valuesById, supply, find, extras } where extras are given
// segments the builder has no slot for (symbolic bases like R0 = 5, V0 = 12,
// Itotal, n, …) — the component appends them to its emitted line verbatim.
export function solverLineToTree(line) {
  const segments = String(line || '').split(',').map((segment) => segment.trim()).filter(Boolean)
  const valuesByLabel = {}
  const extras = []
  let parsedNet = null
  let supply = null
  let find = null
  let flatKind = null

  for (const segment of segments) {
    const netMatch = segment.match(/^net\s*=\s*(.+)$/i)
    if (netMatch) { parsedNet = parseNetTree(netMatch[1]); continue }
    const findMatch = segment.match(/^find\s+([A-Za-z]+\d*)$/i)
    if (findMatch) { find = parseFindTarget(findMatch[1]); continue }
    if (/^(series|parallel)$/i.test(segment)) { flatKind = segment.toLowerCase(); continue }
    // Extras must be clean key = value segments — reasoning prose is dropped,
    // not carried into the emitted solver line.
    const kv = segment.match(/^([A-Za-zβ][A-Za-z0-9_β]*)\s*=\s*([+\-.0-9A-Za-zα-ωΑ-Ω*/()eE\s^]+)$/)
    if (!kv) continue
    const [, key, value] = kv
    const val = value.trim()
    if (/^R\d+$/i.test(key)) { if (val !== key) valuesByLabel[key] = val; continue } // Rn = Rn means "no value"
    const supplySlot = /^V$/i.test(key) ? { kind: 'V', value: val }
      : /^I$/i.test(key) ? { kind: 'I', value: val }
      : /^P\d+$/i.test(key) ? { kind: 'P', element: `R${key.slice(1)}`, value: val }
      : null
    if (supplySlot) {
      if (supply) extras.push(segment) // the builder holds one given — preserve the rest
      else supply = supplySlot
    } else extras.push(segment)
  }

  const valuesById = {}
  if (parsedNet) {
    Object.assign(valuesById, parsedNet.valuesById)
    for (const [label, value] of Object.entries(valuesByLabel)) {
      const leafId = parsedNet.nameToId[label]
      if (leafId) valuesById[leafId] = value
      else extras.push(`${label} = ${value}`) // value for a resistor the net doesn't use
    }
    return { tree: parsedNet.tree, valuesById, supply, find, extras }
  }

  if (flatKind) {
    const names = Object.keys(valuesByLabel).sort((a, b) => a.slice(1) - b.slice(1))
    const leaves = names.map((name) => {
      const leaf = resistorLeaf()
      valuesById[leaf.id] = valuesByLabel[name]
      return leaf
    })
    return { tree: netGroup(flatKind, leaves), valuesById, supply, find, extras }
  }

  if (Object.keys(valuesByLabel).length) {
    throw new Error('No net = expression or series/parallel keyword found — the builder cannot place the resistors without a topology.')
  }
  throw new Error('No resistor network found in that line.')
}
