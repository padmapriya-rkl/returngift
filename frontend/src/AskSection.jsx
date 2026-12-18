import { useState } from "react"

function AskSection({ onAsk, loading }) {
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [error, setError] = useState("")

  async function handleAsk() {
    if (!question.trim()) {
      setError("Type a question first")
      return
    }
    setError("")
    const result = await onAsk(question.trim())
    setAnswer(result)
  }

  return (
    <section className="card">
      <h2>3. Ask</h2>
      <div className="ask-row">
        <input
          type="text"
          value={question}
          onChange={(e) => { setQuestion(e.target.value); setError("") }}
          onKeyDown={(e) => e.key === "Enter" && handleAsk()}
          placeholder='e.g. "What did Divya give?"'
        />
        <button onClick={handleAsk} disabled={loading}>
          {loading ? "Thinking..." : "Ask"}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {answer && <p className="answer">{answer}</p>}
    </section>
  )
}

export default AskSection