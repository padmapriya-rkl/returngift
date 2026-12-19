import { useEffect, useState } from "react"
import UploadSection from "./UploadSection"
import EntriesTable from "./EntriesTable"
import AskSection from "./AskSection"
import { mockEntries } from "./mockData"
import { apiConfigured, askQuestion, listEntries, updateEntry, uploadPage } from "./api"
import "./App.css"

function App() {
  const [eventId, setEventId] = useState("demo-wedding-2026")
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState("")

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

  return (
    <div className="app">
      <h1>ReturnGift 🎁</h1>
      <p>Every gift your family received, searchable.</p>
      {!apiConfigured && <p className="tip">Demo mode: no backend connected, showing sample data.</p>}
      {error && <p className="error">{error}</p>}

      <UploadSection
        eventId={eventId}
        setEventId={setEventId}
        onUpload={handleUpload}
        loading={loading}
      />

      {entries.length > 0 && (
        <section className="card">
          <h2>2. Check the entries</h2>
          <EntriesTable entries={entries} onSave={handleSave} />
        </section>
      )}

      {entries.length > 0 && <AskSection onAsk={handleAsk} loading={asking} />}
    </div>
  )
}

export default App
