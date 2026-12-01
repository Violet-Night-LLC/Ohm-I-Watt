const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

function shuffledOptions(answer, distractors) {
  const options = [...new Set([answer, ...distractors])].slice(0, 4)
  let variation = 1
  while (options.length < 4) {
    const fallback = `${answer} + ${variation++}`
    if (!options.includes(fallback)) options.push(fallback)
  }
  return options.sort(() => Math.random() - 0.5)
}

function ohmsLawProblem(level) {
  const type = randomInt(1, 3)
  if (type === 1) {
    const V = randomInt(3, 12 + level * 3)
    const R = randomInt(2, 10 + level * 5)
    const I = V / R
    const answer = `${formatNumber(I)} A`
    return {
      skill: "Ohm's Law",
      prompt: 'Find the current',
      expression: `V = ${V} V, R = ${R} Ω`,
      mathLatex: String.raw`V = ${V}\,\mathrm{V},\quad R = ${R}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(I + 0.5)} A`, `${formatNumber(I + 1)} A`, `${formatNumber(Math.max(0.1, I - 0.5))} A`]),
      steps: [
        `Use Ohm's Law: $I = V / R$.`,
        `Substitute: $I = ${V} / ${R}$.`,
        `The current is $${answer}$.`,
      ],
    }
  } else if (type === 2) {
    const I = randomInt(1, 3 + level)
    const R = randomInt(5, 20 + level * 10)
    const V = I * R
    const answer = `${V} V`
    return {
      skill: "Ohm's Law",
      prompt: 'Find the voltage',
      expression: `I = ${I} A, R = ${R} Ω`,
      mathLatex: String.raw`I = ${I}\,\mathrm{A},\quad R = ${R}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${V + randomInt(1, 5)} V`, `${V + randomInt(6, 10)} V`, `${Math.max(1, V - randomInt(1, 5))} V`]),
      steps: [
        `Use Ohm's Law: $V = I \\times R$.`,
        `Substitute: $V = ${I} \\times ${R}$.`,
        `The voltage is $${answer}$.`,
      ],
    }
  } else {
    const V = randomInt(6, 24 + level * 6)
    const I = randomInt(1, 4 + level)
    const R = V / I
    const answer = `${formatNumber(R)} Ω`
    return {
      skill: "Ohm's Law",
      prompt: 'Find the resistance',
      expression: `V = ${V} V, I = ${I} A`,
      mathLatex: String.raw`V = ${V}\,\mathrm{V},\quad I = ${I}\,\mathrm{A}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(R + 1)} Ω`, `${formatNumber(R + 2)} Ω`, `${formatNumber(Math.max(1, R - 1))} Ω`]),
      steps: [
        `Use Ohm's Law: $R = V / I$.`,
        `Substitute: $R = ${V} / ${I}$.`,
        `The resistance is $${answer}$.`,
      ],
    }
  }
}

function powerProblem(level) {
  const type = randomInt(1, 3)
  if (type === 1) {
    const V = randomInt(5, 12 + level * 3)
    const I = randomInt(1, 3 + level)
    const P = V * I
    const answer = `${P} W`
    return {
      skill: 'Power',
      prompt: 'Find the power',
      expression: `V = ${V} V, I = ${I} A`,
      mathLatex: String.raw`V = ${V}\,\mathrm{V},\quad I = ${I}\,\mathrm{A}`,
      answer,
      options: shuffledOptions(answer, [`${P + randomInt(1, 5)} W`, `${P + randomInt(6, 15)} W`, `${Math.max(1, P - randomInt(1, 5))} W`]),
      steps: [
        `Use the power formula: $P = V \\times I$.`,
        `Substitute: $P = ${V} \\times ${I}$.`,
        `The power is $${answer}$.`,
      ],
    }
  } else if (type === 2) {
    const I = randomInt(1, 3 + level)
    const R = randomInt(5, 20 + level * 10)
    const P = I * I * R
    const answer = `${P} W`
    return {
      skill: 'Power',
      prompt: 'Find the power',
      expression: `I = ${I} A, R = ${R} Ω`,
      mathLatex: String.raw`I = ${I}\,\mathrm{A},\quad R = ${R}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${P + randomInt(1, 10)} W`, `${P + randomInt(11, 25)} W`, `${Math.max(1, P - randomInt(1, 10))} W`]),
      steps: [
        `Use the power formula: $P = I^2 R$.`,
        `Substitute: $P = ${I}^2 \\times ${R}$.`,
        `The power is $${answer}$.`,
      ],
    }
  } else {
    const V = randomInt(5, 12 + level * 3)
    const R = randomInt(5, 20 + level * 10)
    const P = (V * V) / R
    const answer = `${formatNumber(P)} W`
    return {
      skill: 'Power',
      prompt: 'Find the power',
      expression: `V = ${V} V, R = ${R} Ω`,
      mathLatex: String.raw`V = ${V}\,\mathrm{V},\quad R = ${R}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(P + 1)} W`, `${formatNumber(P + 2)} W`, `${formatNumber(Math.max(0.1, P - 1))} W`]),
      steps: [
        `Use the power formula: $P = V^2 / R$.`,
        `Substitute: $P = ${V}^2 / ${R}$.`,
        `The power is $${answer}$.`,
      ],
    }
  }
}

function seriesParallelProblem(level) {
  const type = randomInt(1, 5)
  if (type >= 4) return networkDiagramProblem(level)
  if (type === 1) {
    const R1 = randomInt(2, 10 + level * 5)
    const R2 = randomInt(2, 10 + level * 5)
    const R3 = randomInt(2, 10 + level * 5)
    const Rtotal = R1 + R2 + R3
    const answer = `${Rtotal} Ω`
    return {
      skill: 'Series/Parallel',
      prompt: 'Find the equivalent resistance (series)',
      expression: `R₁ = ${R1} Ω, R₂ = ${R2} Ω, R₃ = ${R3} Ω`,
      mathLatex: String.raw`R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega,\; R_3 = ${R3}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${Rtotal + randomInt(1, 5)} Ω`, `${Rtotal + randomInt(6, 15)} Ω`, `${Math.max(1, Rtotal - randomInt(1, 5))} Ω`]),
      steps: [
        `For series resistors: $R_{\\text{eq}} = R_1 + R_2 + R_3$.`,
        `Add them: $${R1} + ${R2} + ${R3} = ${Rtotal}$.`,
        `The equivalent resistance is $${answer}$.`,
      ],
    }
  } else if (type === 2) {
    const R1 = randomInt(2, 10 + level * 3)
    const R2 = randomInt(2, 10 + level * 3)
    const Rtotal = (R1 * R2) / (R1 + R2)
    const answer = `${formatNumber(Rtotal)} Ω`
    return {
      skill: 'Series/Parallel',
      prompt: 'Find the equivalent resistance (parallel)',
      expression: `R₁ = ${R1} Ω, R₂ = ${R2} Ω`,
      mathLatex: String.raw`R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(Rtotal + 1)} Ω`, `${formatNumber(Rtotal + 2)} Ω`, `${formatNumber(Math.max(0.1, Rtotal - 1))} Ω`]),
      steps: [
        `For two parallel resistors: $R_{\\text{eq}} = \\frac{R_1 R_2}{R_1 + R_2}$.`,
        `Substitute: $R_{\\text{eq}} = \\frac{${R1} \\times ${R2}}{${R1} + ${R2}}$.`,
        `Calculate: $R_{\\text{eq}} = \\frac{${R1 * R2}}{${R1 + R2}} = ${answer}$.`,
      ],
    }
  } else {
    const R1 = randomInt(2, 8 + level * 2)
    const R2 = randomInt(2, 8 + level * 2)
    const R3 = randomInt(2, 8 + level * 2)
    const Rparallel = (R1 * R2) / (R1 + R2)
    const Rtotal = Rparallel + R3
    const answer = `${formatNumber(Rtotal)} Ω`
    return {
      skill: 'Series/Parallel',
      prompt: 'Find the equivalent resistance (series-parallel)',
      expression: `R₁ = ${R1} Ω, R₂ = ${R2} Ω (parallel), R₃ = ${R3} Ω (series)`,
      mathLatex: String.raw`R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega\text{ (parallel)},\; R_3 = ${R3}\,\Omega\text{ (series)}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(Rtotal + 1)} Ω`, `${formatNumber(Rtotal + 2)} Ω`, `${formatNumber(Math.max(0.1, Rtotal - 1))} Ω`]),
      steps: [
        `First, find parallel equivalent of R₁ and R₂: $R_{\\text{parallel}} = \\frac{${R1} \\times ${R2}}{${R1} + ${R2}} = ${formatNumber(Rparallel)}\\,\\Omega$.`,
        `Then add series R₃: $R_{\\text{eq}} = ${formatNumber(Rparallel)} + ${R3} = ${formatNumber(Rtotal)}\\,\\Omega$.`,
        `The total equivalent resistance is $${answer}$.`,
      ],
    }
  }
}

// Resistor-network diagram problems: a tree of { kind: 'series'|'parallel'|'resistor' }
// nodes rendered as a schematic in PracticePage. Values map R-labels to "n Ω" strings.
function netLeaf() {
  return { kind: 'resistor' }
}

function evalNetTree(node, values, labels) {
  if (node.kind === 'resistor') return parseFloat(values[labels.get(node)])
  const kids = node.children.map((child) => evalNetTree(child, values, labels))
  return node.kind === 'series' ? kids.reduce((sum, r) => sum + r, 0) : 1 / kids.reduce((sum, r) => sum + 1 / r, 0)
}

function describeNetTree(node, labels) {
  if (node.kind === 'resistor') return labels.get(node).replace(/^R(\d+)$/, 'R_$1')
  const joiner = node.kind === 'series' ? ' + ' : ' \\| '
  return `(${node.children.map((child) => describeNetTree(child, labels)).join(joiner)})`
}

function networkDiagramProblem(level) {
  const templates = [
    { build: () => ({ kind: 'parallel', children: [netLeaf(), { kind: 'series', children: [netLeaf(), netLeaf()] }] }), min: 1 },
    { build: () => ({ kind: 'parallel', children: [{ kind: 'series', children: [netLeaf(), netLeaf()] }, netLeaf()] }), min: 1 },
    { build: () => ({ kind: 'series', children: [netLeaf(), { kind: 'parallel', children: [netLeaf(), netLeaf()] }] }), min: 1 },
    { build: () => ({ kind: 'parallel', children: [netLeaf(), netLeaf(), netLeaf()] }), min: 2 },
    { build: () => ({ kind: 'parallel', children: [{ kind: 'series', children: [netLeaf(), netLeaf()] }, { kind: 'series', children: [netLeaf(), netLeaf()] }] }), min: 3 },
  ]
  const allowed = templates.filter((template) => level >= template.min)
  const tree = allowed[randomInt(0, allowed.length - 1)].build()
  const leaves = []
  const collect = (node) => { if (node.kind === 'resistor') leaves.push(node); else node.children.forEach(collect) }
  collect(tree)
  const labels = new Map(leaves.map((leaf, index) => [leaf, `R${index + 1}`]))
  const values = {}
  const numbers = {}
  leaves.forEach((leaf, index) => {
    const ohms = randomInt(2, 8 + level * 4)
    values[`R${index + 1}`] = `${ohms} Ω`
    numbers[`R${index + 1}`] = ohms
  })
  const Req = evalNetTree(tree, values, labels)
  const givens = leaves.map((_, index) => `R${index + 1} = ${numbers[`R${index + 1}`]} Ω`)
  const givensLatex = givens.map((given) => given.replace(/(\d+) Ω/, '$1\\,\\Omega').replace(/R(\d)/, 'R_$1')).join(',\\; ')
  const netTex = describeNetTree(tree, labels).slice(1, -1)

  if (randomInt(1, 2) === 1 || leaves.length > 3) {
    const answer = `${formatNumber(Req)} Ω`
    return {
      skill: 'Series/Parallel',
      prompt: 'The diagram shows a resistor network between terminals A and B. Find the equivalent resistance.',
      expression: givens.join(', '),
      mathLatex: givensLatex,
      diagram: { tree, values },
      answer,
      options: shuffledOptions(answer, [`${formatNumber(Req + randomInt(1, 4))} Ω`, `${formatNumber(Req + randomInt(5, 10))} Ω`, `${formatNumber(Math.max(0.1, Req - randomInt(1, 4)))} Ω`]),
      steps: [
        `Read the network from the diagram: $R_{\\text{eq}} = ${netTex}$ — series adds, parallel combines by reciprocals.`,
        `Work inside-out: reduce each inner group first, then combine.`,
        `The equivalent resistance is $${answer}$.`,
      ],
    }
  }
  const V = randomInt(6, 12 + level * 4)
  const Itotal = V / Req
  const answer = `${formatNumber(Itotal)} A`
  return {
    skill: 'Series/Parallel',
    prompt: `The diagram shows a resistor network between terminals A and B. A ${V} V battery is connected across them. Find the total current drawn.`,
    expression: `${givens.join(', ')}, V = ${V} V`,
    mathLatex: `${givensLatex},\\; V = ${V}\\,\\mathrm{V}`,
    diagram: { tree, values },
    answer,
    options: shuffledOptions(answer, [`${formatNumber(Itotal + 0.5)} A`, `${formatNumber(Itotal + 1)} A`, `${formatNumber(Math.max(0.05, Itotal - 0.5))} A`]),
    steps: [
      `Read the network from the diagram: $R_{\\text{eq}} = ${netTex}$ — series adds, parallel combines by reciprocals.`,
      `Equivalent: $R_{\\text{eq}} = ${formatNumber(Req)}\\,\\Omega$.`,
      `Total current: $I = V / R_{\\text{eq}} = ${V} / ${formatNumber(Req)} = ${answer}$.`,
    ],
  }
}

function driftVelocityProblem(level) {
  const n = (randomInt(5, 10) * 1e28).toExponential(1)
  const A = randomInt(1, 3) * 1e-6
  const I = randomInt(2, 5 + level * 2)
  const e = 1.6e-19
  const v_d = I / (n * A * e)
  const answer = `${formatNumber(v_d)} m/s`
  return {
    skill: 'Drift Velocity',
    prompt: 'Find the drift velocity',
    expression: `n = ${n} m⁻³, A = ${A * 1e6} mm², I = ${I} A`,
    mathLatex: String.raw`n = ${n}\,\mathrm{m}^{-3},\; A = ${A * 1e6}\,\mathrm{mm}^2,\; I = ${I}\,\mathrm{A}`,
    answer,
    options: shuffledOptions(answer, [
      `${formatNumber(v_d * 2)} m/s`,
      `${formatNumber(v_d * 10)} m/s`,
      `${formatNumber(v_d / 2)} m/s`,
    ]),
    steps: [
      `Use the formula: $v_d = \\frac{I}{n A e}$.`,
      `Substitute: $v_d = \\frac{${I}}{${n} \\times ${A} \\times 1.6 \\times 10^{-19}}$.`,
      `The drift velocity is $${answer}$.`,
    ],
  }
}

function carrierConcentrationProblem(level) {
  const type = randomInt(1, 3)
  if (type === 1) {
    const Nd = randomInt(1, 5) * Math.pow(10, randomInt(14, 17))
    const ni = 1.5e10
    const n = Nd
    const p = (ni * ni) / Nd
    const answer = `n = ${n.toExponential(1)} cm⁻³, p = ${p.toExponential(1)} cm⁻³`
    return {
      skill: 'Carrier Concentration',
      prompt: 'Find carrier concentrations (n-type)',
      expression: `N_d = ${Nd.toExponential(1)} cm⁻³, n_i = 1.5×10¹⁰ cm⁻³`,
      mathLatex: String.raw`N_d = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3},\; n_i = 1.5\times10^{10}\,\mathrm{cm}^{-3}`,
      answer,
      options: shuffledOptions(answer, [
        `n = ${(Nd/2).toExponential(1)} cm⁻³, p = ${((ni*ni)/(Nd/2)).toExponential(1)} cm⁻³`,
        `n = ${(Nd*2).toExponential(1)} cm⁻³, p = ${((ni*ni)/(Nd*2)).toExponential(1)} cm⁻³`,
        `n = ${ni.toExponential(1)} cm⁻³, p = ${ni.toExponential(1)} cm⁻³`,
      ]),
      steps: [
        `For n-type: $n \\approx N_d = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
        `Use mass action law: $p = n_i^2 / n = (1.5\\times10^{10})^2 / ${Nd.toExponential(1)}$.`,
        `Hole concentration: $p = ${p.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
      ],
    }
  } else if (type === 2) {
    const Na = randomInt(1, 5) * Math.pow(10, randomInt(14, 17))
    const ni = 1.5e10
    const p = Na
    const n = (ni * ni) / Na
    const answer = `p = ${p.toExponential(1)} cm⁻³, n = ${n.toExponential(1)} cm⁻³`
    return {
      skill: 'Carrier Concentration',
      prompt: 'Find carrier concentrations (p-type)',
      expression: `N_a = ${Na.toExponential(1)} cm⁻³, n_i = 1.5×10¹⁰ cm⁻³`,
      mathLatex: String.raw`N_a = ${Na.toExponential(1)}\,\mathrm{cm}^{-3},\; n_i = 1.5\times10^{10}\,\mathrm{cm}^{-3}`,
      answer,
      options: shuffledOptions(answer, [
        `p = ${(Na/2).toExponential(1)} cm⁻³, n = ${((ni*ni)/(Na/2)).toExponential(1)} cm⁻³`,
        `p = ${(Na*2).toExponential(1)} cm⁻³, n = ${((ni*ni)/(Na*2)).toExponential(1)} cm⁻³`,
        `n = ${ni.toExponential(1)} cm⁻³, p = ${ni.toExponential(1)} cm⁻³`,
      ]),
      steps: [
        `For p-type: $p \\approx N_a = ${Na.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
        `Use mass action law: $n = n_i^2 / p = (1.5\\times10^{10})^2 / ${Na.toExponential(1)}$.`,
        `Electron concentration: $n = ${n.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
      ],
    }
  } else {
    const n = randomInt(1, 5) * Math.pow(10, randomInt(14, 17))
    const p = randomInt(1, 5) * Math.pow(10, randomInt(14, 17))
    const ni = Math.sqrt(n * p)
    const answer = `n_i = ${ni.toExponential(1)} cm⁻³`
    return {
      skill: 'Carrier Concentration',
      prompt: 'Find intrinsic carrier concentration',
      expression: `n = ${n.toExponential(1)} cm⁻³, p = ${p.toExponential(1)} cm⁻³`,
      mathLatex: String.raw`n = ${n.toExponential(1)}\,\mathrm{cm}^{-3},\; p = ${p.toExponential(1)}\,\mathrm{cm}^{-3}`,
      answer,
      options: shuffledOptions(answer, [
        `n_i = ${(ni*2).toExponential(1)} cm⁻³`,
        `n_i = ${(ni/2).toExponential(1)} cm⁻³`,
        `n_i = 1.5×10¹⁰ cm⁻³`,
      ]),
      steps: [
        `Use mass action law: $n_i = \\sqrt{n p}$.`,
        `Substitute: $n_i = \\sqrt{${n.toExponential(1)} \\times ${p.toExponential(1)}}$.`,
        `The intrinsic concentration is $${answer}$.`,
      ],
    }
  }
}

function diodeEquationProblem(level) {
  const I0 = Math.pow(10, -randomInt(12, 15))
  const V = 0.6 + randomInt(0, 2) * 0.1
  const n = 1 + randomInt(0, 1) * 0.5
  const kTq = 0.0259
  const exponent = V / (n * kTq)
  const expVal = Math.exp(exponent)
  const I = I0 * (expVal - 1)
  const answer = `${I.toExponential(2)} A`
  return {
    skill: 'Diode Equation',
    prompt: 'Find the diode forward current',
    expression: `I₀ = ${I0.toExponential(1)} A, V = ${V} V, n = ${n}`,
    mathLatex: String.raw`I_0 = ${I0.toExponential(1)}\,\mathrm{A},\; V = ${V}\,\mathrm{V},\; n = ${n}`,
    answer,
    options: shuffledOptions(answer, [
      `${(I * 2).toExponential(2)} A`,
      `${(I / 2).toExponential(2)} A`,
      `${(I * 10).toExponential(2)} A`,
    ]),
    steps: [
      `Use the Shockley diode equation: $I = I_0 [e^{qV/nkT} - 1]$.`,
      `At 300 K, $kT/q \\approx 0.0259\\,\\mathrm{V}$.`,
      `Exponent: $qV/nkT = ${V} / (${n} \\times 0.0259) \\approx ${exponent.toFixed(1)}$.`,
      `Current: $I = ${I0.toExponential(1)} (e^{${exponent.toFixed(1)}} - 1) \\approx ${answer}$.`,
    ],
  }
}

function bjtGainsProblem(level) {
  const type = randomInt(1, 3)
  if (type === 1) {
    const beta = randomInt(50, 200 + level * 50)
    const IB = randomInt(10, 50 + level * 20)
    const IC = beta * IB
    const answer = `${IC} μA`
    return {
      skill: 'BJT Gains',
      prompt: 'Find the collector current',
      expression: `β = ${beta}, I_B = ${IB} μA`,
      mathLatex: String.raw`\\beta = ${beta},\; I_B = ${IB}\,\mu\mathrm{A}`,
      answer,
      options: shuffledOptions(answer, [`${IC + randomInt(10, 50)} μA`, `${IC + randomInt(51, 100)} μA`, `${Math.max(1, IC - randomInt(10, 50))} μA`]),
      steps: [
        `Use the current gain formula: $I_C = \\beta I_B$.`,
        `Substitute: $I_C = ${beta} \\times ${IB}$.`,
        `The collector current is $${answer}$.`,
      ],
    }
  } else if (type === 2) {
    const IC = randomInt(100, 1000 + level * 500)
    const IB = randomInt(5, 50 + level * 10)
    const beta = IC / IB
    const answer = `${formatNumber(beta)}`
    return {
      skill: 'BJT Gains',
      prompt: 'Find the current gain β',
      expression: `I_C = ${IC} μA, I_B = ${IB} μA`,
      mathLatex: String.raw`I_C = ${IC}\,\mu\mathrm{A},\; I_B = ${IB}\,\mu\mathrm{A}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(beta + 10)}`, `${formatNumber(beta + 20)}`, `${formatNumber(Math.max(1, beta - 10))}`]),
      steps: [
        `Use the definition: $\\beta = I_C / I_B$.`,
        `Substitute: $\\beta = ${IC} / ${IB}$.`,
        `The current gain is $\\beta = ${answer}$.`,
      ],
    }
  } else {
    const alpha = 0.95 + randomInt(0, 4) * 0.01
    const beta = alpha / (1 - alpha)
    const answer = `${formatNumber(beta)}`
    return {
      skill: 'BJT Gains',
      prompt: 'Find β from α',
      expression: `α = ${alpha}`,
      mathLatex: String.raw`\\alpha = ${alpha}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(beta + 5)}`, `${formatNumber(beta + 10)}`, `${formatNumber(Math.max(1, beta - 5))}`]),
      steps: [
        'Use the relation: $\\beta = \\alpha / (1 - \\alpha)$.',
        `Substitute: $\\beta = ${alpha} / (1 - ${alpha})$.`,
        `Calculate: $\\beta = ${alpha} / ${(1 - alpha).toFixed(4)} = ${answer}$.`,
      ],
    }
  }
}

function jfetMosfetProblem(level) {
  const type = randomInt(1, 2)
  if (type === 1) {
    const IDSS = randomInt(4, 12 + level * 4)
    const VP = -(randomInt(2, 6 + level * 2))
    const VGS = randomInt(1, Math.abs(VP) - 1) * (VP < 0 ? -1 : 1)
    const ID = IDSS * Math.pow(1 - VGS / VP, 2)
    const answer = `${formatNumber(ID)} mA`
    return {
      skill: 'JFET/MOSFET',
      prompt: 'Find the JFET drain current',
      expression: `I_DSS = ${IDSS} mA, V_P = ${VP} V, V_GS = ${VGS} V`,
      mathLatex: String.raw`I_{DSS} = ${IDSS}\,\mathrm{mA},\; V_P = ${VP}\,\mathrm{V},\; V_{GS} = ${VGS}\,\mathrm{V}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(ID + 1)} mA`, `${formatNumber(ID + 2)} mA`, `${formatNumber(Math.max(0.1, ID - 1))} mA`]),
      steps: [
        `Use the JFET Shockley equation: $I_D = I_{DSS} (1 - V_{GS}/V_P)^2$.`,
        `Substitute: $I_D = ${IDSS} (1 - ${VGS}/${VP})^2$.`,
        `Calculate: $I_D = ${IDSS} \\times ${(1 - VGS/VP).toFixed(3)}^2 = ${answer}$.`,
      ],
    }
  } else {
    const k = randomInt(1, 5) * 0.1
    const Vth = 1 + randomInt(0, 3)
    const VGS = Vth + randomInt(1, 4)
    const ID = k * Math.pow(VGS - Vth, 2)
    const answer = `${formatNumber(ID)} mA`
    return {
      skill: 'JFET/MOSFET',
      prompt: 'Find the MOSFET drain current (saturation)',
      expression: `k = ${k} mA/V², V_th = ${Vth} V, V_GS = ${VGS} V`,
      mathLatex: String.raw`k = ${k}\,\mathrm{mA/V}^2,\; V_{th} = ${Vth}\,\mathrm{V},\; V_{GS} = ${VGS}\,\mathrm{V}`,
      answer,
      options: shuffledOptions(answer, [`${formatNumber(ID + 0.5)} mA`, `${formatNumber(ID + 1)} mA`, `${formatNumber(Math.max(0.1, ID - 0.5))} mA`]),
      steps: [
        `Use the MOSFET square law: $I_D = k (V_{GS} - V_{th})^2$.`,
        `Substitute: $I_D = ${k} (${VGS} - ${Vth})^2$.`,
        `Calculate: $I_D = ${k} \\times ${VGS - Vth}^2 = ${answer}$.`,
      ],
    }
  }
}

export function createProblem(skill, level = 1) {
  switch (skill) {
    case "Ohm's Law":
      return ohmsLawProblem(level)
    case 'Power':
      return powerProblem(level)
    case 'Series/Parallel':
      return seriesParallelProblem(level)
    case 'Drift Velocity':
      return driftVelocityProblem(level)
    case 'Carrier Concentration':
      return carrierConcentrationProblem(level)
    case 'Diode Equation':
      return diodeEquationProblem(level)
    case 'BJT Gains':
      return bjtGainsProblem(level)
    case 'JFET/MOSFET':
      return jfetMosfetProblem(level)
    default:
      return ohmsLawProblem(level)
  }
}

export function createAppliedProblem(field, level = 1) {
  if (field === 'Circuit Analysis') {
    const type = randomInt(1, 3)
    if (type === 1) {
      const V = randomInt(10, 24 + level * 6)
      const R1 = randomInt(5, 15 + level * 5)
      const R2 = randomInt(5, 15 + level * 5)
      const R3 = randomInt(5, 15 + level * 5)
      const Rtotal = R1 + R2 + R3
      const I = V / Rtotal
      const answer = `${formatNumber(I)} A`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'A battery drives current through three series resistors. Find the circuit current.',
        expression: `V = ${V} V, R₁ = ${R1} Ω, R₂ = ${R2} Ω, R₃ = ${R3} Ω`,
        mathLatex: String.raw`V = ${V}\,\mathrm{V},\; R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega,\; R_3 = ${R3}\,\Omega`,
        answer,
        options: shuffledOptions(answer, [`${formatNumber(I + 0.2)} A`, `${formatNumber(I + 0.5)} A`, `${formatNumber(Math.max(0.1, I - 0.2))} A`]),
        steps: [
          `Total series resistance: $R_{\\text{eq}} = ${R1} + ${R2} + ${R3} = ${Rtotal}\,\Omega$.`,
          `Apply Ohm's Law: $I = V / R_{\\text{eq}} = ${V} / ${Rtotal}$.`,
          `The circuit current is $${answer}$.`,
        ],
      }
    } else if (type === 2) {
      const V = randomInt(10, 24 + level * 4)
      const R1 = randomInt(5, 20 + level * 5)
      const R2 = randomInt(5, 20 + level * 5)
      const Rparallel = (R1 * R2) / (R1 + R2)
      const I = V / Rparallel
      const answer = `${formatNumber(I)} A`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'A battery is connected across two parallel resistors. Find the total current from the battery.',
        expression: `V = ${V} V, R₁ = ${R1} Ω, R₂ = ${R2} Ω`,
        mathLatex: String.raw`V = ${V}\,\mathrm{V},\; R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega`,
        answer,
        options: shuffledOptions(answer, [`${formatNumber(I + 0.2)} A`, `${formatNumber(I + 0.5)} A`, `${formatNumber(Math.max(0.1, I - 0.2))} A`]),
        steps: [
          `Parallel equivalent: $R_{\\text{eq}} = \\frac{${R1} \\times ${R2}}{${R1} + ${R2}} = ${formatNumber(Rparallel)}\,\Omega$.`,
          `Total current: $I = V / R_{\\text{eq}} = ${V} / ${formatNumber(Rparallel)}$.`,
          `The battery supplies $${answer}$.`,
        ],
      }
    } else {
      const V = randomInt(10, 24 + level * 4)
      const R1 = randomInt(5, 15 + level * 5)
      const R2 = randomInt(5, 15 + level * 5)
      const R3 = randomInt(5, 15 + level * 5)
      const R23 = (R2 * R3) / (R2 + R3)
      const Rtotal = R1 + R23
      const I = V / Rtotal
      const answer = `${formatNumber(I)} A`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'A series-parallel circuit with a battery. Find the total current.',
        expression: `V = ${V} V, R₁ = ${R1} Ω (series), R₂ = ${R2} Ω, R₃ = ${R3} Ω (parallel)`,
        mathLatex: String.raw`V = ${V}\,\mathrm{V},\; R_1 = ${R1}\,\Omega\text{ (series)},\; R_2 = ${R2}\,\Omega,\; R_3 = ${R3}\,\Omega\text{ (parallel)}`,
        answer,
        options: shuffledOptions(answer, [`${formatNumber(I + 0.2)} A`, `${formatNumber(I + 0.5)} A`, `${formatNumber(Math.max(0.1, I - 0.2))} A`]),
        steps: [
          `Parallel part: $R_{23} = \\frac{${R2} \\times ${R3}}{${R2} + ${R3}} = ${formatNumber(R23)}\,\Omega$.`,
          `Total: $R_{\\text{eq}} = ${R1} + ${formatNumber(R23)} = ${formatNumber(Rtotal)}\,\Omega$.`,
          `Current: $I = ${V} / ${formatNumber(Rtotal)} = ${answer}$.`,
        ],
      }
    }
  }

  if (field === 'Semiconductor Devices') {
    const type = randomInt(1, 3)
    if (type === 1) {
      const Nd = randomInt(1, 5) * Math.pow(10, randomInt(15, 17))
      const ni = 1.5e10
      const n = Nd
      const p = (ni * ni) / Nd
      const answer = `n = ${n.toExponential(1)} cm⁻³, p = ${p.toExponential(1)} cm⁻³`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'An n-type silicon sample has a known donor concentration. Find the electron and hole concentrations at 300 K.',
        expression: `N_d = ${Nd.toExponential(1)} cm⁻³, n_i = 1.5×10¹⁰ cm⁻³`,
        mathLatex: String.raw`N_d = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3},\; n_i = 1.5\times10^{10}\,\mathrm{cm}^{-3}`,
        answer,
        options: shuffledOptions(answer, [
          `n = ${(Nd/2).toExponential(1)} cm⁻³, p = ${((ni*ni)/(Nd/2)).toExponential(1)} cm⁻³`,
          `n = ${(Nd*2).toExponential(1)} cm⁻³, p = ${((ni*ni)/(Nd*2)).toExponential(1)} cm⁻³`,
          `n = ${ni.toExponential(1)} cm⁻³, p = ${ni.toExponential(1)} cm⁻³`,
        ]),
        steps: [
          `For n-type at room temperature: $n \\approx N_d = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
          `Mass action law: $p = n_i^2 / n = (1.5\\times10^{10})^2 / ${Nd.toExponential(1)}$.`,
          `Hole concentration: $p = ${p.toExponential(1)}\,\mathrm{cm}^{-3}$ (minority carriers).`,
        ],
      }
    } else if (type === 2) {
      const I0 = Math.pow(10, -randomInt(12, 14))
      const V = 0.65 + randomInt(0, 2) * 0.05
      const n = 1
      const kTq = 0.0259
      const exponent = V / (n * kTq)
      const I = I0 * (Math.exp(exponent) - 1)
      const answer = `${I.toExponential(2)} A`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'A silicon p-n junction diode is forward biased. Find the forward current.',
        expression: `I₀ = ${I0.toExponential(1)} A, V = ${V} V, n = ${n}`,
        mathLatex: String.raw`I_0 = ${I0.toExponential(1)}\,\mathrm{A},\; V = ${V}\,\mathrm{V},\; n = ${n}`,
        answer,
        options: shuffledOptions(answer, [
          `${(I * 2).toExponential(2)} A`,
          `${(I / 2).toExponential(2)} A`,
          `${(I * 10).toExponential(2)} A`,
        ]),
        steps: [
          `Shockley diode equation: $I = I_0 [e^{qV/nkT} - 1]$.`,
          `At 300 K, $kT/q \\approx 0.0259\,\mathrm{V}$.`,
          `Exponent: ${V} / (${n} \\times 0.0259) \\approx ${exponent.toFixed(1)}.`,
          `Forward current: $I \\approx ${answer}$.`,
        ],
      }
    } else {
      const beta = randomInt(80, 150)
      const IB = randomInt(10, 40)
      const IC = beta * IB
      const answer = `${IC} μA`
      return {
        skill: 'Applied Physics',
        field,
        prompt: 'An NPN transistor in common-emitter configuration. Find the collector current.',
        expression: `β = ${beta}, I_B = ${IB} μA`,
        mathLatex: String.raw`\\beta = ${beta},\; I_B = ${IB}\,\mu\mathrm{A}`,
        answer,
        options: shuffledOptions(answer, [`${IC + randomInt(10, 50)} μA`, `${IC + randomInt(51, 100)} μA`, `${Math.max(1, IC - randomInt(10, 50))} μA`]),
        steps: [
          `In active region: $I_C = \\beta I_B$.`,
          `Substitute: $I_C = ${beta} \\times ${IB}$.`,
          `Collector current: $${answer}$.`,
        ],
      }
    }
  }

  const V = randomInt(10, 24 + level * 4)
  const R1 = randomInt(5, 15 + level * 5)
  const R2 = randomInt(5, 15 + level * 5)
  const Rtotal = R1 + R2
  const I = V / Rtotal
  const P = I * I * Rtotal
  const answer = `${formatNumber(P)} W`
  return {
    skill: 'Applied Physics',
    field: 'Electronic Design',
    prompt: 'A series circuit with a battery and two resistors. Find the total power dissipated.',
    expression: `V = ${V} V, R₁ = ${R1} Ω, R₂ = ${R2} Ω`,
    mathLatex: String.raw`V = ${V}\,\mathrm{V},\; R_1 = ${R1}\,\Omega,\; R_2 = ${R2}\,\Omega`,
    answer,
    options: shuffledOptions(answer, [`${formatNumber(P + 1)} W`, `${formatNumber(P + 2)} W`, `${formatNumber(Math.max(0.1, P - 1))} W`]),
    steps: [
      `Total resistance: $R_{\\text{eq}} = ${R1} + ${R2} = ${Rtotal}\,\Omega$.`,
      `Current: $I = V / R_{\\text{eq}} = ${V} / ${Rtotal} = ${formatNumber(I)}\,\mathrm{A}$.`,
      `Power: $P = I^2 R = ${formatNumber(I)}^2 \\times ${Rtotal} = ${answer}$.`,
    ],
  }
}

function formatAppliedNumber(value) {
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100)
}

export function resolveAssignments(expression) {
  const assigns = {}
  const pattern = /([A-Za-zβ][A-Za-z0-9_β]*)\s*=\s*([+-]?[^,=]+)/g
  for (const match of expression.matchAll(pattern)) assigns[match[1]] = match[2].trim()
  const values = {}
  const resolved = []
  const raw = { ...assigns }
  let guard = 30
  while (guard-- > 0) {
    const pending = Object.keys(assigns).filter((key) => !(key in values))
    if (!pending.length) break
    let progressed = false
    for (const name of pending) {
      let complete = true
      const substituted = assigns[name].replace(/[A-Za-zβ][A-Za-z0-9_β]*/g, (token, offset, whole) => {
        const before = whole[offset - 1]
        if (/[\d.]/.test(before || '')) return token
        if (token in values) return `(${values[token]})`
        complete = false
        return token
      })
      if (!complete || !/^[\d.eE+\-*/()\s]+$/.test(substituted)) continue
      const value = Function(`"use strict"; return (${substituted})`)()
      if (typeof value === 'number' && Number.isFinite(value)) {
        values[name] = value
        resolved.push({ name, expr: assigns[name], value })
        progressed = true
      }
    }
    if (!progressed) break
  }
  return { values, resolved, raw }
}

function quantityOf(expr, values) {
  let sub = String(expr)
  for (const [key, val] of Object.entries(values)) {
    sub = sub.replace(new RegExp(`(?<![\\d.A-Za-zβ])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\dA-Za-zβ])`, 'g'), `(${val})`)
  }
  const ids = []
  for (const match of sub.matchAll(/[A-Za-zβ][A-Za-z0-9_β]*/g)) {
    if (/[\d.]/.test(sub[match.index - 1] || '')) continue
    ids.push(match[0])
  }
  const uniq = [...new Set(ids)]
  if (uniq.length > 1) return null
  if (uniq.length === 1) {
    sub = sub.replace(new RegExp(`(?<![\\d.A-Za-zβ])${uniq[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\dA-Za-zβ])`, 'g'), '(1)')
  }
  if (!/^[\d.eE+\-*/()\s]+$/.test(sub)) return null
  const coef = Function(`"use strict"; return (${sub})`)()
  return typeof coef === 'number' && Number.isFinite(coef) ? { coef, sym: uniq[0] || null } : null
}

function parseNet(text) {
  const tokens = String(text).match(/\|\||[A-Za-zβ][A-Za-z0-9_β]*|\d+(?:\.\d+)?|[()+]/g) || []
  let pos = 0
  const peek = () => tokens[pos]
  function parseFactor() {
    const token = tokens[pos++]
    if (token === undefined) throw new Error('The network expression ends unexpectedly.')
    if (token === '(') {
      const node = parseExpr()
      if (tokens[pos] !== ')') throw new Error('Unbalanced parenthesis in the network expression.')
      pos++
      return node
    }
    if (/^\d/.test(token)) return { num: parseFloat(token) }
    return { ref: token }
  }
  function parseTerm() {
    let node = parseFactor()
    while (peek() === '||') { pos++; node = { op: '||', children: [node, parseFactor()] } }
    return node
  }
  function parseExpr() {
    let node = parseTerm()
    while (peek() === '+') { pos++; node = { op: '+', children: [node, parseTerm()] } }
    return node
  }
  const tree = parseExpr()
  if (pos < tokens.length) throw new Error('Could not parse the network — check the brackets and symbols.')
  return tree
}

function netResistance(node, quant) {
  if (node.num !== undefined) return node.num
  if (node.ref) {
    const q = quant[node.ref]
    if (!q) throw new Error(`Unknown element ${node.ref} in the network — give it a value first.`)
    return q.coef
  }
  const kids = node.children.map((child) => netResistance(child, quant))
  return node.op === '+' ? kids.reduce((sum, r) => sum + r, 0) : 1 / kids.reduce((sum, r) => sum + 1 / r, 0)
}

function netDistrib(node, quant, V, out) {
  if (node.num !== undefined) return
  if (node.ref) {
    const R = quant[node.ref].coef
    out[node.ref] = { V, I: V / R, P: (V * V) / R }
    return
  }
  const R = netResistance(node, quant)
  for (const child of node.children) {
    const Rc = netResistance(child, quant)
    netDistrib(child, quant, node.op === '+' ? V * (Rc / R) : V, out)
  }
}

function describeNet(node, kind) {
  if (node.ref) return node.ref
  if (node.num !== undefined) return String(node.num)
  const joiner = node.op === '+' ? ' in series with ' : ' in parallel with '
  return node.children.map((child) => (child.children ? `(${describeNet(child)})` : describeNet(child))).join(joiner)
}

function niceFrac(x) {
  const round = Math.round(x)
  if (Math.abs(x - round) < 1e-9) return { n: round, d: 1 }
  for (let d = 2; d <= 64; d++) {
    const n = Math.round(x * d)
    if (Math.abs(x - n / d) < 1e-9) return { n, d }
  }
  return null
}

function renderCoefUnit(coef, unit) {
  if (!unit) return formatNumber(coef)
  const frac = niceFrac(coef)
  if (!frac) return `${formatNumber(coef)}·${unit}`
  if (frac.d === 1) return frac.n === 1 ? unit : `${frac.n}·${unit}`
  if (frac.n === 1 && !unit.includes('/') && !unit.includes('·')) return `${unit}/${frac.d}`
  return `(${frac.n}/${frac.d})·${unit}`
}

export function solveMathInput(mode, input) {
  const expression = input.trim().replaceAll('−', '-').replaceAll('×', '*')
  if (!expression) throw new Error('Type a problem first, and we\'ll work through it together.')

  if (mode === "Ohm's Law") {
    const match = expression.match(/V\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*R\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match) {
      const V = parseFloat(match[1])
      const R = parseFloat(match[2])
      if (R === 0) throw new Error('Resistance cannot be zero.')
      const I = V / R
      const answer = `I = ${formatNumber(I)} A`
      return {
        skill: mode,
        answer,
        steps: [
          `Use Ohm's Law: $I = V / R$.`,
          `Substitute: $I = ${V} / ${R}$.`,
          `The current is $${answer}$.`,
        ],
      }
    }
    const match2 = expression.match(/I\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*R\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match2) {
      const I = parseFloat(match2[1])
      const R = parseFloat(match2[2])
      const V = I * R
      const answer = `V = ${V} V`
      return {
        skill: mode,
        answer,
        steps: [
          `Use Ohm's Law: $V = I \\times R$.`,
          `Substitute: $V = ${I} \\times ${R}$.`,
          `The voltage is $${answer}$.`,
        ],
      }
    }
    const match3 = expression.match(/V\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*I\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match3) {
      const V = parseFloat(match3[1])
      const I = parseFloat(match3[2])
      if (I === 0) throw new Error('Current cannot be zero.')
      const R = V / I
      const answer = `R = ${formatNumber(R)} Ω`
      return {
        skill: mode,
        answer,
        steps: [
          `Use Ohm's Law: $R = V / I$.`,
          `Substitute: $R = ${V} / ${I}$.`,
          `The resistance is $${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "V = 12, R = 6" or "I = 2, R = 6" or "V = 12, I = 2"')
  }

  if (mode === 'Power') {
    const match = expression.match(/V\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*I\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match) {
      const V = parseFloat(match[1])
      const I = parseFloat(match[2])
      const P = V * I
      const answer = `P = ${P} W`
      return {
        skill: mode,
        answer,
        steps: [
          `Use the power formula: $P = V \\times I$.`,
          `Substitute: $P = ${V} \\times ${I}$.`,
          `The power is $${answer}$.`,
        ],
      }
    }
    const match2 = expression.match(/I\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*R\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match2) {
      const I = parseFloat(match2[1])
      const R = parseFloat(match2[2])
      const P = I * I * R
      const answer = `P = ${P} W`
      return {
        skill: mode,
        answer,
        steps: [
          `Use the power formula: $P = I^2 R$.`,
          `Substitute: $P = ${I}^2 \\times ${R}$.`,
          `The power is $${answer}$.`,
        ],
      }
    }
    const match3 = expression.match(/V\s*=\s*([+-]?\d+(?:\.\d+)?)\s*,\s*R\s*=\s*([+-]?\d+(?:\.\d+)?)/i)
    if (match3) {
      const V = parseFloat(match3[1])
      const R = parseFloat(match3[2])
      const P = (V * V) / R
      const answer = `P = ${formatNumber(P)} W`
      return {
        skill: mode,
        answer,
        steps: [
          `Use the power formula: $P = V^2 / R$.`,
          `Substitute: $P = ${V}^2 / ${R}$.`,
          `The power is $${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "V = 12, I = 2" or "I = 2, R = 6" or "V = 12, R = 6"')
  }

  if (mode === 'Series/Parallel') {
    const topology = /\bseries\b/i.test(expression) ? 'series' : /\bparallel\b/i.test(expression) ? 'parallel' : null
    const { values, resolved, raw } = resolveAssignments(expression)
    const quant = {}
    for (const [name, expr] of Object.entries(raw)) {
      const q = quantityOf(expr, values)
      if (q) quant[name] = q
    }
    const usedSyms = new Set(Object.values(quant).map((q) => q.sym).filter(Boolean))
    const resistorKeys = Object.keys(quant)
      .filter((key) => /^R\d+$/i.test(key) && !usedSyms.has(key))
      .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
    const netRaw = raw.net ?? raw.network ?? raw.Net ?? null
    const symbolic = Boolean(netRaw) || resistorKeys.some((key) => quant[key].sym !== null)
    const supplyV = quant.V ?? quant.emf ?? quant.E ?? quant.VAB ?? null
    const supplyI = quant.I ?? null
    if (resistorKeys.length < 2 && !netRaw) {
      throw new Error('Try a format like "R1 = 10, R2 = 20, parallel, V = 12" — or a network like "net = R1 || (R2 + R3), R1 = 2*R0, R2 = R0, R3 = R0, P1 = P0, find P3"')
    }
    const resistors = resistorKeys.map((key) => quant[key].coef)
    const kind = topology || (resistors.length === 2 ? 'parallel' : 'series')
    const steps = []
    const derived = resolved.filter((entry) => /[A-Za-zβ*+\-/]/.test(entry.expr))
    if (derived.length) {
      steps.push(`Resolve the related resistors: ${derived.map((entry) => `$${entry.name} = ${entry.expr} = ${formatNumber(entry.value)}$`).join(', ')}.`)
    }
    const numeric = !symbolic

    if (numeric) {
      const supplyVn = supplyV && !supplyV.sym ? supplyV.coef : null
      const supplyIn = supplyI && !supplyI.sym ? supplyI.coef : null
      let Req
      if (kind === 'series') {
        Req = resistors.reduce((sum, r) => sum + r, 0)
        steps.push(`For series resistors: $R_{\\text{eq}} = ${resistorKeys.join(' + ')} = ${formatNumber(Req)}\\,\\Omega$.`)
      } else {
        Req = 1 / resistors.reduce((sum, r) => sum + 1 / r, 0)
        steps.push(resistors.length === 2
          ? `For two parallel resistors: $R_{\\text{eq}} = \\frac{${resistors[0]} \\times ${resistors[1]}}{${resistors[0]} + ${resistors[1]}} = ${formatNumber(Req)}\\,\\Omega$.`
          : `For parallel resistors: $\\frac{1}{R_{\\text{eq}}} = ${resistors.map((r) => `\\frac{1}{${formatNumber(r)}}`).join(' + ')}$, so $R_{\\text{eq}} = ${formatNumber(Req)}\\,\\Omega$.`)
      }
      let answer = `R_eq = ${formatNumber(Req)} Ω (${kind})`
      if (supplyVn == null && supplyIn == null) {
        steps.push(kind === 'series'
          ? 'In series, every resistor carries the same current and the voltages add up to the supply voltage.'
          : 'In parallel, every resistor sees the same voltage and the branch currents add up to the supply current.')
        steps.push('Add a supply to also get currents and per-resistor quantities — e.g. ", V = 12" or ", I = 2".')
      }
      if (supplyVn != null || supplyIn != null) {
        const totalI = supplyIn != null ? supplyIn : supplyVn / Req
        const totalV = supplyVn != null ? supplyVn : supplyIn * Req
        if (supplyVn != null) steps.push(`Total current from the supply: $I = V / R_{\\text{eq}} = ${supplyVn} / ${formatNumber(Req)} = ${formatNumber(totalI)}\\,\\mathrm{A}$.`)
        else steps.push(`Voltage across the network: $V = I \\times R_{\\text{eq}} = ${supplyIn} \\times ${formatNumber(Req)} = ${formatNumber(totalV)}\\,\\mathrm{V}$.`)
        const branchLines = kind === 'series'
          ? resistorKeys.slice(0, 4).map((key, i) => `$V_{${key}} = I \\times ${key} = ${formatNumber(totalI * resistors[i])}\\,\\mathrm{V}$`)
          : resistorKeys.slice(0, 4).map((key, i) => `$I_{${key}} = V / ${key} = ${formatNumber(totalV / resistors[i])}\\,\\mathrm{A}$`)
        steps.push(`Per-${kind === 'series' ? 'resistor voltage' : 'branch current'}: ${branchLines.join(', ')}${resistorKeys.length > 4 ? ' …' : ''}.`)
        answer = supplyVn != null
          ? `R_eq = ${formatNumber(Req)} Ω (${kind}), I = ${formatNumber(totalI)} A`
          : `R_eq = ${formatNumber(Req)} Ω (${kind}), V = ${formatNumber(totalV)} V`
      }
      return { skill: mode, answer, steps }
    }

    // symbolic / mixed-network path: coefficient arithmetic in the base unit
    const baseSyms = [...new Set(resistorKeys.map((key) => quant[key].sym).filter(Boolean))]
    if (baseSyms.length > 1) throw new Error('Stick to one base unit — express every resistor as a multiple of the same symbol, e.g. R0.')
    const baseSym = baseSyms[0] || null
    const unitR = baseSym || 'Ω'
    let tree
    if (netRaw) {
      tree = parseNet(netRaw)
    } else {
      tree = { op: kind === 'series' ? '+' : '||', children: resistorKeys.map((ref) => ({ ref })) }
    }
    const leafRefs = []
    const collect = (node) => { if (node.ref) leafRefs.push(node.ref); (node.children || []).forEach(collect) }
    collect(tree)
    const Req = netResistance(tree, quant)
    steps.push(netRaw
      ? `Network: ${describeNet(tree)}. Equivalent: $R_{\\text{eq}} = ${formatNumber(Req)}\\,${baseSym || '\\Omega'}$.`
      : `${kind === 'series' ? 'Series' : 'Parallel'} network: $R_{\\text{eq}} = ${formatNumber(Req)}\\,${baseSym || '\\Omega'}$.`)

    const findMatch = expression.match(/\bfind\s*[:=]?\s*([A-Za-z][\w]*)/i) || expression.match(/,\s*([A-Za-z][\w]*)\s*=\s*\?\s*$/)
    const find = findMatch ? findMatch[1] : null
    const powerRef = leafRefs.map((ref) => ({ pk: `P${ref.slice(1)}`, ref })).find((entry) => quant[entry.pk])

    const out = {}
    let uP = '', uI = '', uV = '', factor = { P: 1, I: 1, V: 1 }
    let modeLabel = ''
    if (powerRef) {
      netDistrib(tree, quant, 1, out)
      const pkNorm = out[powerRef.ref].P
      const refQ = quant[powerRef.pk]
      uP = refQ.sym || ''
      for (const ref of leafRefs) out[ref] = { V: out[ref].V, I: out[ref].I, P: (out[ref].P / pkNorm) * refQ.coef }
      modeLabel = `Normalize with the supply at 1: powers come out as fractions of ${powerRef.pk}${refQ.sym ? ` (= ${refQ.sym})` : ''}.`
    } else if (supplyV) {
      netDistrib(tree, quant, 1, out)
      const sym = supplyV.sym
      uV = sym || 'V'; uI = sym ? `${sym}/${unitR}` : 'A'; uP = sym ? `${sym}^2/${unitR}` : 'W'
      factor = { P: supplyV.coef ** 2, I: supplyV.coef, V: supplyV.coef }
      modeLabel = sym ? `Normalize with the supply at 1 — scale each result by ${sym}.` : ''
    } else if (supplyI) {
      netDistrib(tree, quant, Req, out)
      const sym = supplyI.sym
      uI = sym || 'A'; uV = sym ? `${sym}·${unitR}` : 'V'; uP = sym ? `${sym}^2·${unitR}` : 'W'
      factor = { P: supplyI.coef ** 2, I: supplyI.coef, V: supplyI.coef }
      modeLabel = sym ? `Normalize with the total current at 1 — scale each result by ${sym}.` : ''
    } else {
      netDistrib(tree, quant, 1, out)
    }
    if (modeLabel) steps.push(modeLabel)

    const perLeaf = leafRefs.slice(0, 4).map((ref) => `$${ref.replace('R', 'P_')} = ${renderCoefUnit(out[ref].P * factor.P, uP)}$`)
    if (powerRef || supplyV || supplyI) steps.push(`Element powers: ${perLeaf.join(', ')}${leafRefs.length > 4 ? ' …' : ''}.`)

    const itotCoef = (supplyI ? 1 : 1 / Req) * (supplyI ? supplyI.coef : supplyV ? supplyV.coef : 1)
    const resolveTarget = (name) => {
      const mp = name.match(/^[Pp](\d+)$/)
      if (mp && out[`R${mp[1]}`]) return { label: `P${mp[1]}`, coef: out[`R${mp[1]}`].P * factor.P, unit: uP }
      const mi = name.match(/^[Ii](\d+)$/)
      if (mi && out[`R${mi[1]}`]) return { label: `I${mi[1]}`, coef: out[`R${mi[1]}`].I * factor.I, unit: uI }
      const mv = name.match(/^[Vv](\d+)$/)
      if (mv && out[`R${mv[1]}`]) return { label: `V${mv[1]}`, coef: out[`R${mv[1]}`].V * factor.V, unit: uV }
      if (/^r(eq|total|t|_\w+)?$/i.test(name)) return { label: 'R_eq', coef: Req, unit: baseSym || 'Ω' }
      if (/^(itotal|it|isupply)$/i.test(name)) return { label: 'I_total', coef: itotCoef, unit: uI || 'A' }
      if (/^(ptotal|pt|p)$/i.test(name)) {
        const total = leafRefs.reduce((sum, ref) => sum + out[ref].P, 0)
        return { label: 'P_total', coef: total * factor.P, unit: uP || 'W' }
      }
      return null
    }

    if (find) {
      if (powerRef && !/^[Pp]\d+$|^r(eq|total|t|_\w+)?$|^(ptotal|pt|p)$/i.test(find)) {
        throw new Error('With a power reference (Pn = P0) I can only report powers — use V = … or I = … for voltage or current answers.')
      }
      const target = resolveTarget(find)
      if (!target) throw new Error(`I can't find "${find}" in this network — try find P3, I2, V1, Req, Itotal, or Ptotal.`)
      const rendered = renderCoefUnit(target.coef, target.unit === 'Ω' && !baseSym ? 'Ω' : target.unit === 'W' ? '' : target.unit)
      steps.push(`Answer: $${target.label} = ${rendered}$.`)
      return { skill: mode, answer: `${target.label} = ${rendered}`, steps }
    }
    const reqRendered = renderCoefUnit(Req, baseSym || 'Ω')
    steps.push('Add a target like ", find P3" or ", find I2" to name the quantity you want.')
    return { skill: mode, answer: `R_eq = ${reqRendered}`, steps }
  }

  if (mode === 'Drift Velocity') {
    const match = expression.match(/n\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*A\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*I\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match) {
      const n = parseFloat(match[1])
      const A = parseFloat(match[2])
      const I = parseFloat(match[3])
      const e = 1.6e-19
      const v_d = I / (n * A * e)
      const answer = `v_d = ${formatNumber(v_d)} m/s`
      return {
        skill: mode,
        answer,
        steps: [
          `Use the formula: $v_d = \\frac{I}{n A e}$.`,
          `Substitute: $v_d = \\frac{${I}}{${n} \\times ${A} \\times 1.6 \\times 10^{-19}}$.`,
          `The drift velocity is $${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "n = 8.5e28, A = 1e-6, I = 5"')
  }

  if (mode === 'Carrier Concentration') {
    const match = expression.match(/N[da]\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*n[ia]\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match) {
      const Nd = parseFloat(match[1])
      const ni = parseFloat(match[2])
      const isNtype = expression.toLowerCase().includes('n_d') || expression.toLowerCase().includes('nd')
      if (isNtype) {
        const n = Nd
        const p = (ni * ni) / Nd
        const answer = `n = ${n.toExponential(1)} cm⁻³, p = ${p.toExponential(1)} cm⁻³`
        return {
          skill: mode,
          answer,
          steps: [
            `For n-type: $n \\approx N_d = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
            `Mass action law: $p = n_i^2 / n = ${ni.toExponential(1)}^2 / ${Nd.toExponential(1)}$.`,
            `Hole concentration: $p = ${p.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
          ],
        }
      } else {
        const p = Nd
        const n = (ni * ni) / Nd
        const answer = `p = ${p.toExponential(1)} cm⁻³, n = ${n.toExponential(1)} cm⁻³`
        return {
          skill: mode,
          answer,
          steps: [
            `For p-type: $p \\approx N_a = ${Nd.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
            `Mass action law: $n = n_i^2 / p = ${ni.toExponential(1)}^2 / ${Nd.toExponential(1)}$.`,
            `Electron concentration: $n = ${n.toExponential(1)}\,\mathrm{cm}^{-3}$.`,
          ],
        }
      }
    }
    throw new Error('Try a format like "Nd = 1e16, ni = 1.5e10" or "Na = 1e16, ni = 1.5e10"')
  }

  if (mode === 'Diode Equation') {
    const match = expression.match(/I[₀0]\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*V\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*(?:,\s*n\s*=\s*([\d.]+(?:e[+-]?\d+)?))?/i)
    if (match) {
      const I0 = parseFloat(match[1])
      const V = parseFloat(match[2])
      const n = match[3] ? parseFloat(match[3]) : 1
      const kTq = 0.0259
      const exponent = V / (n * kTq)
      const I = I0 * (Math.exp(exponent) - 1)
      const answer = `I = ${I.toExponential(2)} A`
      return {
        skill: mode,
        answer,
        steps: [
          `Use Shockley equation: $I = I_0 [e^{qV/nkT} - 1]$.`,
          `At 300 K, $kT/q \\approx 0.0259\,\mathrm{V}$.`,
          `Exponent: $qV/nkT = ${V} / (${n} \\times 0.0259) \\approx ${exponent.toFixed(1)}$.`,
          `Current: $I = ${I0.toExponential(1)} (e^{${exponent.toFixed(1)}} - 1) \\approx ${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "I0 = 1e-12, V = 0.7, n = 1"')
  }

  if (mode === 'BJT Gains') {
    const match = expression.match(/(?:β|beta)\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*I[Bb]\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match) {
      const beta = parseFloat(match[1])
      const IB = parseFloat(match[2])
      const IC = beta * IB
      const answer = `I_C = ${IC} μA`
      return {
        skill: mode,
        answer,
        steps: [
          `Use the current gain formula: $I_C = \\beta I_B$.`,
          `Substitute: $I_C = ${beta} \\times ${IB}$.`,
          `The collector current is $${answer}$.`,
        ],
      }
    }
    const match2 = expression.match(/I[Cc]\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*I[Bb]\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match2) {
      const IC = parseFloat(match2[1])
      const IB = parseFloat(match2[2])
      const beta = IC / IB
      const answer = `β = ${formatNumber(beta)}`
      return {
        skill: mode,
        answer,
        steps: [
          'Use the definition: $\\beta = I_C / I_B$.',
          `Substitute: $\\beta = ${IC} / ${IB}$.`,
          `The current gain is $\\beta = ${answer}$.`,
        ],
      }
    }
    const match3 = expression.match(/(?:α|alpha)\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match3) {
      const alpha = parseFloat(match3[1])
      const beta = alpha / (1 - alpha)
      const answer = `β = ${formatNumber(beta)}`
      return {
        skill: mode,
        answer,
        steps: [
          'Use the relation: $\\beta = \\alpha / (1 - \\alpha)$.',
          `Substitute: $\\beta = ${alpha} / (1 - ${alpha})$.`,
          `Calculate: $\\beta = ${alpha} / ${(1 - alpha).toFixed(4)} = ${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "β = 100, IB = 20" or "IC = 2000, IB = 20" or "alpha = 0.99"')
  }

  if (mode === 'JFET/MOSFET') {
    const match = expression.match(/I[Dd]SS\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*V[Pp]\s*=\s*([+-]?[\d.]+(?:e[+-]?\d+)?)\s*,\s*V[Gg][Ss]\s*=\s*([+-]?[\d.]+(?:e[+-]?\d+)?)/i)
    if (match) {
      const IDSS = parseFloat(match[1])
      const VP = parseFloat(match[2])
      const VGS = parseFloat(match[3])
      const ID = IDSS * Math.pow(1 - VGS / VP, 2)
      const answer = `I_D = ${formatNumber(ID)} mA`
      return {
        skill: mode,
        answer,
        steps: [
          `Use JFET equation: $I_D = I_{DSS} (1 - V_{GS}/V_P)^2$.`,
          `Substitute: $I_D = ${IDSS} (1 - ${VGS}/${VP})^2$.`,
          `Calculate: $I_D = ${IDSS} \\times ${(1 - VGS/VP).toFixed(3)}^2 = ${answer}$.`,
        ],
      }
    }
    const match2 = expression.match(/k\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*V[_\s]?th\s*=\s*([\d.]+(?:e[+-]?\d+)?)\s*,\s*V[Gg][Ss]\s*=\s*([\d.]+(?:e[+-]?\d+)?)/i)
    if (match2) {
      const k = parseFloat(match2[1])
      const Vth = parseFloat(match2[2])
      const VGS = parseFloat(match2[3])
      const ID = k * Math.pow(VGS - Vth, 2)
      const answer = `I_D = ${formatNumber(ID)} mA`
      return {
        skill: mode,
        answer,
        steps: [
          `Use MOSFET square law: $I_D = k (V_{GS} - V_{th})^2$.`,
          `Substitute: $I_D = ${k} (${VGS} - ${Vth})^2$.`,
          `Calculate: $I_D = ${k} \\times ${VGS - Vth}^2 = ${answer}$.`,
        ],
      }
    }
    throw new Error('Try a format like "IDSS = 8, VP = -4, VGS = -1" or "k = 0.5, Vth = 2, VGS = 4"')
  }

  throw new Error('Choose a physics topic to get started.')
}

function formatNumber(value) {
  if (value !== 0 && Math.abs(value) < 0.001) return value.toExponential(2)
  const rounded = Math.round(value * 10000) / 10000
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}