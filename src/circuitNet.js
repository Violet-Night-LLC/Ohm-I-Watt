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
