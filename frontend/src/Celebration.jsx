import { useMemo } from "react"

// Background festivity: balloons rising or petals/leaves drifting down, by function type.
// Purely decorative: sits behind everything and never blocks clicks.
const KIND = {
  wedding: { type: "petal", colors: ["#e8a317", "#d9541e", "#f4c430", "#b22234"] },
  engagement: { type: "petal", colors: ["#e75480", "#f4a6b8", "#f9c5d1"] },
  haldi: { type: "petal", colors: ["#f4c430", "#ff8c00", "#ffd700"] },
  anniversary: { type: "petal", colors: ["#b3263e", "#e7a1b0", "#c8952e"] },
  housewarming: { type: "leaf", colors: ["#3f8f3a", "#5aa84f", "#f28c28"] },
  birthday: { type: "balloon", colors: ["#3b47a8", "#e0679a", "#e0a030", "#2fa38a", "#8b5cf6"] },
  naming: { type: "balloon", colors: ["#f4a6c8", "#9d8bd8", "#7fc8e8", "#f6c26b"] },
  babyshower: { type: "balloon", colors: ["#f4a6c8", "#9d8bd8", "#7fc8e8", "#f6c26b"] },
}

function Balloon({ color }) {
  return (
    <svg width="34" height="70" viewBox="0 0 34 70">
      <path d="M17 2C8 2 2 9 2 18c0 11 9 20 15 22 6-2 15-11 15-22C32 9 26 2 17 2z" fill={color} />
      <path d="M14 40l3 4 3-4z" fill={color} />
      <path d="M17 44c-3 6 3 10 0 16s3 8 0 10" stroke="#9a8f86" strokeWidth="1" fill="none" />
      <ellipse cx="11" cy="13" rx="3" ry="5" fill="#fff" opacity="0.35" />
    </svg>
  )
}

function Petal({ color, type }) {
  return type === "leaf" ? (
    <svg width="16" height="26" viewBox="0 0 16 26">
      <path d="M8 1C1 8 1 18 8 25 15 18 15 8 8 1z" fill={color} />
      <path d="M8 3v20" stroke="#fff" strokeOpacity="0.4" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 16 16">
      <path d="M8 1C3 5 3 11 8 15c5-4 5-10 0-14z" fill={color} />
    </svg>
  )
}

// Stable pseudo-random layout per theme (same every render).
function layout(theme, kind) {
  let seed = theme.length * 97
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  const count = kind.type === "balloon" ? 9 : 16
  return Array.from({ length: count }, (_, i) => ({
    left: rand() * 100,
    delay: rand() * (kind.type === "balloon" ? 9 : 7),
    duration: (kind.type === "balloon" ? 11 : 9) + rand() * 6,
    scale: 0.6 + rand() * 0.7,
    color: kind.colors[i % kind.colors.length],
  }))
}

function Celebration({ theme }) {
  const kind = KIND[theme] || KIND.wedding
  const items = useMemo(() => layout(theme, kind), [theme, kind])

  return (
    <div className={`celebration ${kind.type}`} aria-hidden="true">
      {items.map((it, i) => (
        <span
          key={i}
          className="float-item"
          style={{
            left: `${it.left}%`,
            animationDelay: `${it.delay}s`,
            animationDuration: `${it.duration}s`,
            "--s": it.scale,
          }}
        >
          {kind.type === "balloon" ? <Balloon color={it.color} /> : <Petal color={it.color} type={kind.type} />}
        </span>
      ))}
    </div>
  )
}

// One-off confetti burst (shown when a page has been read).
const CONFETTI = (() => {
  let seed = 12345
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  return Array.from({ length: 70 }, (_, i) => ({
    x: (rand() - 0.5) * 900,
    y: -(200 + rand() * 420),
    r: rand() * 720 - 360,
    color: ["#e8a317", "#d9541e", "#e0679a", "#3b47a8", "#2fa38a", "#8b5cf6"][i % 6],
    delay: rand() * 0.15,
    w: 6 + rand() * 6,
  }))
})()

export function Confetti() {
  const pieces = CONFETTI
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            "--x": `${p.x}px`, "--y": `${p.y}px`, "--r": `${p.r}deg`,
            background: p.color, animationDelay: `${p.delay}s`, width: p.w, height: p.w * 0.45,
          }}
        />
      ))}
    </div>
  )
}

export default Celebration
