const fs = require('fs')
const b64 = fs.readFileSync('public/ohmiwatt-wordmark-plain.png').toString('base64')
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 490" role="img" aria-labelledby="title description">
  <title id="title">Ohm I Watt!</title>
  <desc id="description">The Ohm I Watt! wordmark inside a thin lime circuit border: resistor R on top, source EMF on the bottom, current arrow I on the left.</desc>
  <rect x="30" y="80" width="980" height="360" rx="56" fill="#000000"/>
  <image href="data:image/png;base64,${b64}" x="140" y="141" width="760" height="239"/>
  <g stroke="#8DC63F" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 430 80 L 86 80 Q 30 80 30 136 L 30 384 Q 30 440 86 440 L 490 440"/>
    <path d="M 550 440 L 954 440 Q 1010 440 1010 384 L 1010 136 Q 1010 80 954 80 L 610 80"/>
    <path d="M 430 80 L 448 52 L 466 80 L 484 52 L 502 80 L 520 52 L 538 80 L 556 52 L 574 80 L 592 52 L 610 80"/>
    <line x1="505" y1="420" x2="505" y2="460" stroke-width="8"/>
    <line x1="535" y1="406" x2="535" y2="466" stroke-width="3.5"/>
    <polygon points="30,236 21,258 39,258" fill="#8DC63F" stroke="none"/>
  </g>
  <g fill="#8DC63F" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="bold" text-anchor="middle">
    <text x="520" y="38" font-size="30">R</text>
    <text x="18" y="230" font-size="26">I</text>
    <text x="520" y="484" font-size="26">&#949;</text>
    <text x="562" y="472" font-size="24">+</text>
  </g>
</svg>
`
fs.writeFileSync('public/ohmiwatt-wordmark-circuit.svg', svg)
console.log('wrote', svg.length, 'bytes')
