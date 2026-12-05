const NUMBER = '-?\\d+(?:\\.\\d+)?(?:\\s*(?:x|×|\\*)\\s*10\\^?-?\\d+|[eE][+-]?\\d+)?'

function parseNumber (raw) {
  const compact = String(raw).replace(/\s+/g, '')
  const scientific = compact.match(/^(-?\d+(?:\.\d+)?)[x×*]10\^?(-?\d+)$/i)
  if (scientific) return parseFloat(scientific[1]) * 10 ** parseInt(scientific[2], 10)
  return parseFloat(compact)
}

const SYMBOL_ALIASES = {
  v: 'V', vs: 'V', emf: 'V', 'ε': 'V', e: 'V',
  i: 'I', r: 'R', p: 'P',
  r1: 'R1', r2: 'R2', r3: 'R3', r4: 'R4',
  a: 'A', area: 'A',
  n: 'n', ne: 'n',
  nd: 'Nd', n_d: 'Nd', na: 'Na', n_a: 'Na', ni: 'n_i', n_i: 'n_i',
  i0: 'I0', i_0: 'I0', io: 'I0', is: 'I0', i_s: 'I0',
  beta: 'beta', 'β': 'beta', alpha: 'alpha', 'α': 'alpha',
  ib: 'IB', i_b: 'IB', ic: 'IC', i_c: 'IC', ie: 'IE', i_e: 'IE',
  k: 'k', vth: 'Vth', v_th: 'Vth', vt: 'Vth', v_t: 'Vth',
  vgs: 'VGS', v_gs: 'VGS', idss: 'IDSS', i_dss: 'IDSS', id: 'ID', i_d: 'ID',
  vp: 'VP', v_p: 'VP', vd: 'vd', v_d: 'vd',
  rho: 'rho', 'ρ': 'rho', l: 'L', t: 'T', q: 'q'
}

const UNIT_MAP = [
  { pattern: /^(mv)$/i, sym: 'V', mult: 1e-3 },
  { pattern: /^(v|volt|volts)$/i, sym: 'V', mult: 1 },
  { pattern: /^(kohm|kΩ)$/i, sym: 'R', mult: 1e3 },
  { pattern: /^(mohm|mΩ|megohm|meg)$/i, sym: 'R', mult: 1e6 },
  { pattern: /^(ohm|ohms|ω|Ω)$/i, sym: 'R', mult: 1 },
  { pattern: /^(ma)$/i, sym: 'I', mult: 1e-3 },
  { pattern: /^(µa|ua|μa)$/i, sym: 'I', mult: 1e-6 },
  { pattern: /^(a|amp|amps|ampere|amperes)$/i, sym: 'I', mult: 1 },
  { pattern: /^(mw)$/i, sym: 'P', mult: 1e-3 },
  { pattern: /^(kw)$/i, sym: 'P', mult: 1e3 },
  { pattern: /^(w|watt|watts)$/i, sym: 'P', mult: 1 },
  { pattern: /^(mm2|mm²|mm\^2)$/i, sym: 'A', mult: 1e-6 },
  { pattern: /^(cm2|cm²|cm\^2)$/i, sym: 'A', mult: 1e-4 },
  { pattern: /^(m2|m²|m\^2)$/i, sym: 'A', mult: 1 },
  { pattern: /^(cm-3|cm⁻³|cm\^-3)$/i, sym: 'n', mult: 1e6 },
  { pattern: /^(m-3|m⁻³|m\^-3)$/i, sym: 'n', mult: 1 },
  { pattern: /^(m\/s|ms-1)$/i, sym: 'vd', mult: 1 },
  { pattern: /^(c|coulomb|coulombs)$/i, sym: 'q', mult: 1 },
  { pattern: /^(s|sec|secs|second|seconds)$/i, sym: 'T', mult: 1 }
]

export function extractGivens (text) {
  const givens = []
  const push = (sym, rawValue, rawText) => {
    if (!sym) return
    const value = parseNumber(rawValue)
    if (!Number.isFinite(value)) return
    if (givens.some((g) => g.sym === sym && g.value === value)) return
    givens.push({ sym, value, raw: rawText.trim() })
  }

  const eqPattern = new RegExp(`([A-Za-zα-ωΑ-Ω_][A-Za-z0-9_α-ωΑ-Ω]*)\\s*=\\s*(${NUMBER})`, 'g')
  for (const match of text.matchAll(eqPattern)) {
    const sym = SYMBOL_ALIASES[match[1].toLowerCase()]
    push(sym, match[2], match[0])
  }

  const unitPattern = new RegExp(`(${NUMBER})\\s*(megaohm|megohm|meg|kohm|kΩ|mohm|mΩ|ohm|ohms|ω|Ω|mv|ma|µa|ua|μa|m\\/s|ms-1|mm2|mm²|mm\\^2|cm2|cm²|cm\\^2|m2|m²|m\\^2|cm-3|cm⁻³|cm\\^-3|m-3|m⁻³|m\\^-3|kw|mw|volts?|amps?|amperes?|watts?|coulombs?|seconds?|secs?|v|a|w|s|c)(?=$|[^A-Za-z0-9Ωωµ²³])`, 'gi')
  for (const match of text.matchAll(unitPattern)) {
    const unit = match[2].toLowerCase().replace('mega', 'm')
    const entry = UNIT_MAP.find((item) => item.pattern.test(unit))
    if (!entry) continue
    const value = parseNumber(match[1]) * entry.mult
    if (!Number.isFinite(value)) continue
    if (givens.some((g) => g.sym === entry.sym && g.value === value)) continue
    givens.push({ sym: entry.sym, value, raw: match[0].trim() })
  }

  const carriers = text.match(/(\d+(?:\.\d+)?(?:\s*(?:x|×)\s*10\^?-?\d+|[eE][+-]?\d+)?)\s*(?:free |conduction )?(?:electrons?|carriers?)\s+per\s+(?:cubic\s+)?(?:centi?met(?:er|re)|cm|met(?:er|re)|m)3?/i)
  if (carriers) push('n', carriers[1], carriers[0])

  return givens
}

export const PROBLEM_DOMAINS = [
  {
    mode: 'Series/Parallel',
    keywords: [['series', 6], ['parallel', 6], ['in series', 7], ['in parallel', 7], ['equivalent resistance', 7], ['resistor network', 5], ['combination of resistors', 6], ['network', 2], ['combined', 2], ['resistor', 1], ['resistance', 1]],
    negativeKeywords: [['diode', -3], ['transistor', -3], ['bjt', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['drift', -3], ['doping', -3], ['carrier', -3], ['pn junction', -3], ['base current', -3], ['collector', -3], ['emitter', -3], ['gate', -3], ['drain', -3], ['source', -3], ['threshold', -3], ['pinch', -3], ['saturation current', -3], ['ideality', -3]],
    principles: [
      'Resistors in series share one current — resistances add, and the voltage divider gives each a share proportional to R.',
      'Resistors in parallel share one voltage — reciprocals add (product over sum for two), and the current divider splits I.',
      'Simplify mixed networks inside-out: collapse the innermost series or parallel group, redraw, repeat.'
    ],
    formulas: ['R_{s} = R_1 + R_2 + \\cdots', '\\frac{1}{R_{p}} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\cdots'],
    inputExample: 'R1 = 10, R2 = 20'
  },
  {
    mode: 'Drift Velocity',
    keywords: [['drift', 7], ['carrier density', 6], ['number density', 6], ['free electrons per', 6], ['conduction electron', 5], ['electron density', 5], ['cross-section', 3], ['cross section', 3], ['mean drift', 7]],
    negativeKeywords: [['diode', -3], ['transistor', -3], ['bjt', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['doping', -3], ['pn junction', -3], ['base current', -3], ['collector', -3], ['gate', -3], ['drain', -3], ['threshold', -3], ['pinch', -3], ['saturation current', -3], ['ideality', -3], ['series', -2], ['parallel', -2], ['equivalent resistance', -2]],
    principles: [
      'Current is a slow bulk drift of a huge carrier population: I = n e A v_d.',
      'Solve for v_d with the carrier density n, wire area A, current I, and electron charge e.'
    ],
    formulas: ['I = n e A v_d', 'v_d = \\frac{I}{n A e}'],
    inputExample: 'n = 8.5e28, A = 1e-6, I = 5'
  },
  {
    mode: 'Carrier Concentration',
    keywords: [['doping', 6], ['doped', 5], ['donor', 5], ['acceptor', 5], ['intrinsic', 4], ['n-type', 6], ['p-type', 6], ['carrier concentration', 7], ['mass action', 6], ['hole concentration', 6], ['electron concentration', 6], ['majority carrier', 5], ['minority carrier', 5]],
    negativeKeywords: [['diode', -2], ['transistor', -3], ['bjt', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['drift', -3], ['series', -2], ['parallel', -2], ['equivalent resistance', -2], ['base current', -3], ['collector', -3], ['gate', -3], ['drain', -3], ['threshold', -3], ['pinch', -3], ['saturation current', -2], ['ideality', -2]],
    principles: [
      'Doping fixes the majority carrier density: n ≈ N_d for donors, p ≈ N_a for acceptors.',
      'The mass action law n·p = n_i² then gives the minority carrier density.'
    ],
    formulas: ['n \\cdot p = n_i^2', 'n \\approx N_d \\; \\text{or} \\; p \\approx N_a'],
    inputExample: 'Nd = 1e16, ni = 1.5e10'
  },
  {
    mode: 'Diode Equation',
    keywords: [['diode', 7], ['saturation current', 6], ['forward bias', 5], ['reverse bias', 4], ['ideality', 6], ['shockley', 6], ['pn junction', 5], ['p-n junction', 5], ['junction current', 5], ['knee voltage', 4]],
    negativeKeywords: [['transistor', -3], ['bjt', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['drift', -3], ['doping', -2], ['carrier concentration', -2], ['base current', -3], ['collector', -3], ['gate', -3], ['drain', -3], ['threshold', -2], ['pinch', -2], ['series', -2], ['parallel', -2], ['equivalent resistance', -2]],
    principles: [
      'Diode current grows exponentially with forward voltage — the Shockley equation.',
      'V_T = kT/q ≈ 25.9 mV at 300 K; the ideality factor n sits between 1 and 2.'
    ],
    formulas: ['I = I_0\\left(e^{V/(n V_T)} - 1\\right)', 'V_T \\approx 25.9\\,\\mathrm{mV} \\; @ \\, 300\\,\\mathrm{K}'],
    inputExample: 'I0 = 1e-12, V = 0.7, n = 1'
  },
  {
    mode: 'BJT Gains',
    keywords: [['bjt', 7], ['transistor', 5], ['base current', 6], ['collector current', 6], ['emitter current', 5], ['current gain', 5], ['common emitter', 5], ['common base', 5], ['beta', 4], ['npn', 4], ['pnp', 4]],
    negativeKeywords: [['diode', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['drift', -3], ['doping', -3], ['carrier concentration', -3], ['pn junction', -2], ['gate', -3], ['drain', -3], ['source', -3], ['threshold', -2], ['pinch', -2], ['saturation current', -2], ['ideality', -2], ['series', -2], ['parallel', -2], ['equivalent resistance', -2]],
    principles: [
      'A small base current controls a large collector current: I_C = β I_B.',
      'Charge conservation splits the emitter current: I_E = I_B + I_C, and α = β/(1+β).'
    ],
    formulas: ['I_C = \\beta I_B', 'I_E = I_B + I_C', '\\alpha = \\frac{\\beta}{1+\\beta}'],
    inputExample: 'β = 100, IB = 20'
  },
  {
    mode: 'JFET/MOSFET',
    keywords: [['jfet', 8], ['mosfet', 8], ['fet', 5], ['field effect', 5], ['gate', 3], ['drain', 5], ['pinch', 5], ['pinch-off', 6], ['vgs', 5], ['v_gs', 5], ['vth', 4], ['v_th', 4], ['threshold voltage', 4], ['idss', 6], ['square law', 5], ['transconductance', 4], ['saturation region', 4], ['source', 1]],
    negativeKeywords: [['diode', -3], ['bjt', -3], ['transistor', -2], ['drift', -3], ['doping', -3], ['carrier concentration', -3], ['base current', -3], ['collector', -3], ['emitter', -3], ['pn junction', -2], ['saturation current', -2], ['ideality', -2], ['series', -2], ['parallel', -2], ['equivalent resistance', -2]],
    principles: [
      'Gate voltage — not gate current — controls the channel: FETs are voltage-controlled devices.',
      'JFET square law: I_D = I_DSS(1 − V_GS/V_P)². MOSFET saturation: I_D = k(V_GS − V_th)².'
    ],
    formulas: ['I_D = I_{DSS}\\left(1 - \\frac{V_{GS}}{V_P}\\right)^2', 'I_D = k\\,(V_{GS} - V_{th})^2'],
    inputExample: 'IDSS = 8, VP = -4, VGS = -1'
  },
  {
    mode: 'Power',
    keywords: [['power', 7], ['watt', 4], ['wattage', 5], ['dissipat', 6], ['heat', 3], ['heating', 4], ['joule heating', 6], ['kilowatt', 4], ['kwh', 4], ['kw-h', 4], ['bulb', 4], ['rated', 3], ['rating', 3], ['energy consumed', 5], ['electric energy', 4], ['energy', 1]],
    negativeKeywords: [['diode', -2], ['transistor', -2], ['bjt', -2], ['fet', -2], ['jfet', -2], ['mosfet', -2], ['drift', -2], ['doping', -2], ['carrier', -2], ['base current', -2], ['collector', -2], ['gate', -2], ['drain', -2], ['threshold', -2], ['pinch', -2], ['saturation current', -2], ['ideality', -2]],
    principles: [
      'Electric power is energy converted per second: P = VI.',
      'Pick the form matching the knowns: P = I²R when current is common (series), P = V²/R when voltage is common (parallel, mains).',
      'Heat dissipated over time: H = I²Rt.'
    ],
    formulas: ['P = VI = I^2R = \\frac{V^2}{R}', 'H = I^2 R t'],
    inputExample: 'V = 12, I = 2'
  },
  {
    mode: "Ohm's Law",
    keywords: [['ohm', 5], ['ohms', 4], ['voltage across', 4], ['potential difference', 4], ['current through', 3], ['volt', 2], ['ampere', 2], ['amp', 1], ['resistor', 1], ['resistance', 1], ['current', 1], ['voltage', 1]],
    negativeKeywords: [['diode', -3], ['transistor', -3], ['bjt', -3], ['fet', -3], ['jfet', -3], ['mosfet', -3], ['drift', -3], ['doping', -3], ['carrier concentration', -3], ['base current', -3], ['collector', -3], ['emitter', -3], ['gate', -3], ['drain', -3], ['source', -3], ['threshold', -3], ['pinch', -3], ['saturation current', -3], ['ideality', -3], ['series', -2], ['parallel', -2], ['equivalent resistance', -2], ['resistor network', -2], ['combination of resistors', -2]],
    principles: [
      'Ohm\'s law ties the three circuit quantities together: V = IR.',
      'Any two of voltage, current, and resistance determine the third.'
    ],
    formulas: ['V = IR', 'I = \\frac{V}{R}', 'R = \\frac{V}{I}'],
    inputExample: 'V = 12, R = 6'
  }
]

export function suggestInput (mode, givens) {
  const values = (sym) => givens.filter((g) => g.sym === sym).map((g) => g.value)
  const fmt = (v) => (Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-2 && v !== 0)) ? v.toExponential(4).replace('e+', 'e') : String(v)
  const pair = (sym) => values(sym).length ? `${sym === 'beta' ? 'β' : sym} = ${fmt(values(sym)[0])}` : null

  if (mode === "Ohm's Law") {
    const found = [pair('V'), pair('I'), pair('R')].filter(Boolean)
    return found.length >= 2 ? { input: found.slice(0, 2).join(', ') } : null
  }
  if (mode === 'Power') {
    if (values('V').length && values('I').length) return { input: `${pair('V')}, ${pair('I')}` }
    if (values('I').length && values('R').length) return { input: `${pair('I')}, ${pair('R')}` }
    if (values('V').length && values('R').length) return { input: `${pair('V')}, ${pair('R')}` }
    return null
  }
  if (mode === 'Series/Parallel') {
    const explicit = ['R1', 'R2', 'R3', 'R4'].map(pair).filter(Boolean)
    if (explicit.length >= 2) return { input: explicit.join(', ') }
    const resistances = values('R')
    if (resistances.length >= 2) return { input: resistances.slice(0, 4).map((v, i) => `R${i + 1} = ${fmt(v)}`).join(', ') }
    return null
  }
  if (mode === 'Drift Velocity') {
    const found = [pair('n'), pair('A'), pair('I')]
    return found.every(Boolean) ? { input: found.join(', ') } : null
  }
  if (mode === 'Carrier Concentration') {
    const dopant = pair('Nd') || pair('Na')
    const intrinsic = pair('n_i')
    return dopant && intrinsic ? { input: `${dopant}, ${intrinsic}` } : null
  }
  if (mode === 'Diode Equation') {
    const found = [pair('I0'), pair('V'), pair('n')]
    return found[0] && found[1] ? { input: found.filter(Boolean).join(', ') } : null
  }
  if (mode === 'BJT Gains') {
    const found = [pair('beta'), pair('IB')]
    return found.every(Boolean) ? { input: found.join(', ') } : null
  }
  if (mode === 'JFET/MOSFET') {
    const jfet = [pair('IDSS'), pair('VP'), pair('VGS')]
    if (jfet.every(Boolean)) return { input: jfet.join(', ') }
    const mosfet = [pair('k'), pair('Vth'), pair('VGS')]
    if (mosfet.every(Boolean)) return { input: mosfet.join(', ') }
    return null
  }
  return null
}

export function classifyProblem (text) {
  const source = String(text || '')
  const lower = ` ${source.toLowerCase().replace(/[₍₎]/g, ' ')} `
  const givens = extractGivens(source)

  const matches = PROBLEM_DOMAINS
    .map((domain) => {
      let score = 0
      for (const [keyword, weight] of domain.keywords) {
        if (lower.includes(keyword)) score += weight
      }
      // Apply negative keywords to reduce false positives
      if (domain.negativeKeywords) {
        for (const [negKeyword, negWeight] of domain.negativeKeywords) {
          if (lower.includes(negKeyword)) score += negWeight // negWeight is negative
        }
      }
      return { mode: domain.mode, score }
    })
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)

  if (lower.includes('resistor') || lower.includes('resistance') || lower.includes('resistors')) {
    const seriesHit = lower.includes('series') || lower.includes('parallel')
    if (seriesHit) {
      const match = matches.find((item) => item.mode === 'Series/Parallel')
      if (match) match.score += 2
      matches.sort((a, b) => b.score - a.score)
    }
  }

  const best = matches[0]?.score >= 3
    ? { ...PROBLEM_DOMAINS.find((domain) => domain.mode === matches[0].mode), score: matches[0].score }
    : null

  return {
    matches: matches.slice(0, 3),
    best,
    givens,
    suggestion: best ? suggestInput(best.mode, givens) : null,
    confidence: !best ? 'none' : best.score >= 8 ? 'strong' : 'likely'
  }
}
