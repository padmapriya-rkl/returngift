import { useEffect } from "react"
// Shows everything one person gave, and suggests what to give back at their function.
const money = (n) => Number(n || 0).toLocaleString("en-IN")

// Families usually return the same amount or a little more.
// Gifts traditionally end in 1 (101, 501, 1001), so suggest that.
function suggestions(amount) {
  if (!amount) return []
  const same = amount % 10 === 1 ? amount : amount + 1
  const step = amount >= 100000 ? 10000 : amount >= 10000 ? 1000 : amount >= 1000 ? 500 : 100
  const more = Math.ceil((amount + 1) / step) * step + 1
  return [
    { label: "Same as they gave", value: same },
    { label: "A little more", value: more },
  ]
}

function ReturnPlanner({ person, entries, onClose }) {
  // Escape key closes the planner.
  useEffect(() => {
    if (!person) return
    const onKey = (e) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [person, onClose])

  if (!person) return null
  const key = person.toLowerCase()
  const theirs = entries.filter((e) => (e.name_english || "").toLowerCase() === key)
  const total = theirs.reduce((s, e) => s + (Number(e.amount) || 0), 0)
  const gifts = theirs.map((e) => e.gift_item).filter(Boolean)

  return (
    <div className="overlay" onClick={onClose}>
      <div className="planner" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Return gift for ${person}`}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <span className="hero-badge">Return planner</span>
        <h3>{person}</h3>
        <p className="planner-sub">
          {theirs.length === 1 ? "1 entry" : `${theirs.length} entries`} in your register
          {theirs[0]?.name_original && theirs[0].name_original !== person && <> · written as “{theirs[0].name_original}”</>}
        </p>

        <div className="planner-gave">
          <span className="label">They gave</span>
          <span className="big">₹{money(total)}</span>
          {gifts.length > 0 && <span className="meta">Gift: {gifts.join(", ")}</span>}
        </div>

        {total > 0 && (
          <>
            <p className="planner-q">Going to their function? You could give:</p>
            <div className="planner-options">
              {suggestions(total).map((s) => (
                <div key={s.label} className="option">
                  <span className="label">{s.label}</span>
                  <span className="amt">₹{money(s.value)}</span>
                </div>
              ))}
            </div>
            <p className="planner-note">Amounts ending in 1 (like ₹1,001) are a common shagun / moi custom.</p>
          </>
        )}
      </div>
    </div>
  )
}

export default ReturnPlanner
