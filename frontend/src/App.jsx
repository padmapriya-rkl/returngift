import { useEffect, useState } from "react"
import UploadSection from "./UploadSection"
import EntriesTable from "./EntriesTable"
import AskSection from "./AskSection"
import ReturnPlanner from "./ReturnPlanner"
import { THEMES, themeById } from "./themes"
import Icon from "./Icon"
import Decoration from "./Decoration"
import { mockEntries } from "./mockData"
import { apiConfigured, askQuestion, listEntries, updateEntry, uploadPage } from "./api"
import "./App.css"

function App() {
  const [eventId, setEventId] = useState("demo-wedding-2026")
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState("")
  const [person, setPerson] = useState(null)
  const [themeId, setThemeId] = useState("wedding")
  const theme = themeById(themeId)

  // Apply the function's colours to the whole page.
  useEffect(() => {
    document.documentElement.dataset.theme = themeId
  }, [themeId])

  function pickTheme(id) {
    const old = themeById(themeId)
    setThemeId(id)
    // Swap the example function name if the user hasn't typed their own.
    if (!eventId.trim() || eventId === old.example || eventId === "demo-wedding-2026") {
      setEventId(themeById(id).example)
    }
  }

  // Load saved entries for this function from the backend.
  useEffect(() => {
    if (!apiConfigured || !eventId.trim()) return
    const timer = setTimeout(() => {
      listEntries(eventId.trim())
        .then(setEntries)
        .catch((e) => setError(e.message))
    }, 400)
    return () => clearTimeout(timer)
  }, [eventId])

  async function handleUpload(file) {
    setLoading(true)
    setError("")
    try {
      if (apiConfigured) {
        const newEntries = await uploadPage(eventId.trim(), file)
        setEntries((prev) => [...prev, ...newEntries])
      } else {
        // No backend configured: use sample data so the UI still works.
        await new Promise((r) => setTimeout(r, 1500))
        const stamp = Date.now()
        setEntries((prev) => [...prev, ...mockEntries.map((e) => ({ ...e, entryId: `${e.entryId}-${stamp}` }))])
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(entryId, fields) {
    setError("")
    setEntries((prev) =>
      prev.map((e) => (e.entryId === entryId ? { ...e, ...fields, confidence: "verified" } : e))
    )
    if (apiConfigured) {
      try {
        await updateEntry(eventId.trim(), entryId, fields)
      } catch (e) {
        setError(`Could not save the fix: ${e.message}`)
      }
    }
  }

  async function handleAsk(question) {
    setAsking(true)
    setError("")
    try {
      if (apiConfigured) return await askQuestion(eventId.trim(), question)
      // No backend: simple name search in the browser.
      const q = question.toLowerCase()
      const matches = entries.filter((e) => {
        const name = (e.name_english || "").toLowerCase()
        return name && name.split(" ").some((word) => word.length > 2 && q.includes(word))
      })
      if (matches.length === 0) return "No matching entry found."
      return (
        matches
          .map((e) => `${e.name_english} gave ₹${e.amount?.toLocaleString("en-IN") ?? "?"}`)
          .join(". ") + "."
      )
    } catch (e) {
      setError(e.message)
      return ""
    } finally {
      setAsking(false)
    }
  }

  const total = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const toReview = entries.filter((e) => e.confidence !== "high" && e.confidence !== "verified").length

  return (
    <>
    <Decoration theme={themeId} key={themeId} />
    <div className="app">
      <header className="hero">
        <span className="hero-badge">{theme.badge}</span>
        <div className="hero-mark" key={theme.id}><Icon name={theme.icon} size={34} strokeWidth={1.4} /></div>
        <h1>ReturnGift</h1>
        <p>Turn your family's handwritten {theme.label.toLowerCase()} gift register into a list you can search, and know what to give back.</p>
        <div className="theme-picker" role="radiogroup" aria-label="Which function?">
          <span className="theme-q">Which function?</span>
          {THEMES.map((t) => (
            <button
              key={t.id}
              role="radio"
              aria-checked={t.id === themeId}
              className={`theme-chip ${t.id === themeId ? "active" : ""}`}
              onClick={() => pickTheme(t.id)}
            >
              <Icon name={t.icon} size={16} /> {t.label}
            </button>
          ))}
        </div>
        <div className="steps">
          <span className="step-pill"><b>1</b>Photo of a page</span>
          <span className="step-pill"><b>2</b>AI reads the handwriting</span>
          <span className="step-pill"><b>3</b>Ask who gave what</span>
        </div>
      </header>

      {!apiConfigured && <div className="banner demo">Demo mode: no backend connected, showing sample data.</div>}
      {error && <div className="banner error"><Icon name="alert" size={16} /> {error}</div>}

      <UploadSection
        eventId={eventId}
        setEventId={setEventId}
        onUpload={handleUpload}
        loading={loading}
      />

      {loading && (
        <section className="card skeleton-card" aria-label="Reading the page">
          <p className="skeleton-title">Reading the handwriting… this takes about 10 seconds</p>
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton-row" />)}
        </section>
      )}

      {entries.length > 0 && (
        <div className="stats">
          <div className="stat"><div className="label">Entries</div><div className="value">{entries.length}</div></div>
          <div className="stat money"><div className="label">Total received</div><div className="value">₹{total.toLocaleString("en-IN")}</div></div>
          <div className="stat review"><div className="label">To check</div><div className="value">{toReview}</div></div>
        </div>
      )}

      {entries.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2><span className="num">2</span>Check the entries</h2>
            <span className="card-sub">Yellow rows were hard to read: tap “Check this”. Tap a name to plan a return gift.</span>
          </div>
          <EntriesTable entries={entries} onSave={handleSave} onPerson={setPerson} />
        </section>
      )}

      {entries.length > 0 && <AskSection onAsk={handleAsk} loading={asking} entries={entries} occasion={theme.occasion} />}

      <ReturnPlanner person={person} entries={entries} onClose={() => setPerson(null)} />

      <p className="footer">Built on AWS · Amazon Bedrock · Lambda · DynamoDB · S3 · Amplify</p>
    </div>
    </>
  )
}

export default App
