// Festive top border drawn in SVG, different for each function type.
const W = 1200

function Garland({ colors, swags = 6 }) {
  // Marigold / rose garland hanging in swags.
  const flowers = []
  const span = W / swags
  for (let s = 0; s < swags; s++) {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      const x = s * span + t * span
      const y = 10 + Math.sin(Math.PI * t) * 34
      flowers.push(<circle key={`${s}-${i}`} cx={x} cy={y} r={7} fill={colors[(s + i) % colors.length]} />)
    }
    // hanging tassel
    const tx = s * span + span / 2
    flowers.push(
      <g key={`t${s}`}>
        <line x1={tx} y1={44} x2={tx} y2={62} stroke={colors[0]} strokeWidth="2" />
        <circle cx={tx} cy={66} r={5} fill={colors[1]} />
      </g>
    )
  }
  return <>{flowers}</>
}

function Thoranam({ leaf, flower }) {
  // Mango-leaf door decoration (housewarming).
  const items = []
  items.push(<line key="rope" x1="0" y1="8" x2={W} y2="8" stroke="#8a6d3b" strokeWidth="3" />)
  for (let x = 20; x < W; x += 40) {
    items.push(
      <path
        key={x}
        d={`M${x} 8 C ${x - 13} 26, ${x - 7} 46, ${x} 58 C ${x + 7} 46, ${x + 13} 26, ${x} 8 Z`}
        fill={leaf}
        opacity={0.92}
      />,
      <line key={`v${x}`} x1={x} y1={10} x2={x} y2={54} stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />,
      <circle key={`f${x}`} cx={x + 20} cy={14} r={5} fill={flower} />
    )
  }
  return <>{items}</>
}

function Bunting({ colors }) {
  // Party flags (birthday).
  const items = []
  const step = 60
  items.push(
    <path key="string" d={`M0 8 ${Array.from({ length: W / step + 1 }, (_, i) => `Q ${i * step + step / 2} 20 ${(i + 1) * step} 8`).join(" ")}`}
      stroke="#6b6b8a" strokeWidth="1.5" fill="none" />
  )
  for (let i = 0; i < W / step; i++) {
    const x = i * step + 8
    items.push(
      <path key={i} d={`M${x} 11 L${x + 44} 11 L${x + 22} 52 Z`} fill={colors[i % colors.length]} opacity={0.9} />
    )
  }
  return <>{items}</>
}

function Stars({ colors }) {
  // Soft stars and moons (naming ceremony / baby shower).
  const items = []
  for (let i = 0; i < 30; i++) {
    const x = 20 + i * 40
    const y = 14 + ((i * 37) % 40)
    const r = 4 + (i % 3) * 2
    const c = colors[i % colors.length]
    if (i % 5 === 0) {
      items.push(<path key={i} d={`M${x} ${y - r * 1.4} a ${r * 1.4} ${r * 1.4} 0 1 0 ${r * 1.4} ${r * 2.2} a ${r} ${r} 0 1 1 ${-r * 1.4} ${-r * 2.2} Z`} fill={c} />)
    } else {
      const pts = Array.from({ length: 10 }, (_, k) => {
        const a = (Math.PI / 5) * k - Math.PI / 2
        const rr = k % 2 ? r * 0.45 : r
        return `${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`
      }).join(" ")
      items.push(<polygon key={i} points={pts} fill={c} />)
    }
  }
  return <>{items}</>
}

const DECOR = {
  wedding: <Garland colors={["#e8a317", "#d9541e", "#f4c430", "#b22234"]} />,
  engagement: <Garland colors={["#e75480", "#f4a6b8", "#c8952e", "#ffffff"]} swags={5} />,
  haldi: <Garland colors={["#f4c430", "#ff8c00", "#ffd700", "#e86a10"]} swags={7} />,
  babyshower: <Stars colors={["#f4a6c8", "#9d8bd8", "#7fc8e8", "#f6c26b"]} />,
  naming: <Stars colors={["#d98bb0", "#9d8bd8", "#f6c26b", "#7fc8e8"]} />,
  housewarming: <Thoranam leaf="#3f8f3a" flower="#f28c28" />,
  birthday: <Bunting colors={["#3b47a8", "#e0679a", "#e0a030", "#2fa38a", "#8b5cf6"]} />,
  anniversary: <Garland colors={["#b3263e", "#e7a1b0", "#c8952e", "#8a1c2b"]} swags={5} />,
}

function Decoration({ theme }) {
  return (
    <div className="decoration" aria-hidden="true">
      <svg viewBox={`0 0 ${W} 76`} preserveAspectRatio="xMidYMin slice" width="100%" height="76">
        {DECOR[theme] || DECOR.wedding}
      </svg>
    </div>
  )
}

export default Decoration
