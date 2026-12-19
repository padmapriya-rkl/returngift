import { useState } from "react"
import Icon from "./Icon"

// The AI sometimes adds markdown (**bold**, "1. ... 2. ..."): show it as clean lines instead.
function tidy(text) {
  return text
    .replace(/\*\*|__/g, "")
    .replace(/\s+(\d+)\.\s+(?=\S)/g, "\n$1. ")
    .trim()
}

function AskSection({ onAsk, loading, entries, occasion = "wedding" }) {
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [error, setError] = useState("")

  // Build example questions from the names on the page.
  const names = [...new Set(entries.map((e) => e.name_english).filter(Boolean))]
  const suggestions = []
  if (names[0]) suggestions.push(`What did ${names[0]} give?`)
  if (names[1]) suggestions.push(`We're going to ${names[1]}'s ${occasion}. What should we give?`)
  suggestions.push("Who gave gold or silver?")

  async function ask(q) {
    const text = (q ?? question).trim()
    if (!text) {
      setError("Type a question first")
      return
    }
    setQuestion(text)
    setError("")
    setAnswer("")
    const result = await onAsk(text)
    setAnswer(result)
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2><span className="num">3</span>Ask</h2>
        <span className="card-sub">Finds people even if their name is written differently</span>
      </div>

      <div className="ask-row">
        <input
          type="text"
          value={question}
          onChange={(e) => { setQuestion(e.target.value); setError("") }}
          onKeyDown={(e) => e.key === "Enter" && ask()}
          placeholder='e.g. "What did Murugan uncle give?"'
        />
        <button onClick={() => ask()} disabled={loading}>
          {loading ? (<><span className="spinner" />Thinking…</>) : "Ask"}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}

      <div className="chips">
        {suggestions.map((s) => (
          <button key={s} className="chip" disabled={loading} onClick={() => ask(s)}>
            {s}
          </button>
        ))}
      </div>

      {answer && (
        <div className="answer">
          <span className="answer-icon"><Icon name="sparkle" size={20} /></span>
          <span className="answer-text">{tidy(answer)}</span>
        </div>
      )}
    </section>
  )
}

export default AskSection
