import { useState } from "react"
import UploadSection from "./UploadSection"
import EntriesTable from "./EntriesTable"
import AskSection from "./AskSection"
import { mockEntries } from "./mockData"
import "./App.css"

function App() {
  const [eventId, setEventId] = useState("demo-wedding-2026")
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [asking, setAsking] = useState(false)

  async function handleUpload(file) {
    setLoading(true)
    // Fake for now: wait 2 seconds, then show mock entries.
    // Later this calls the real backend.
    await new Promise((r) => setTimeout(r, 2000))
    setEntries((prev) => [...prev, ...mockEntries])
    setLoading(false)
  }

  function handleSave(entryId, fields) {
    // Later this also calls the backend (PUT /entries/{id})
    setEntries((prev) =>
      prev.map((e) =>
        e.entryId === entryId ? { ...e, ...fields, confidence: "verified" } : e
      )
    )
  }

  async function handleAsk(question) {
    setAsking(true)
    // Fake for now: simple name search in the browser.
    // Later this calls the backend (POST /ask) and Bedrock answers.
    await new Promise((r) => setTimeout(r, 800))
    const q = question.toLowerCase()
    const matches = entries.filter((e) => {
      const name = (e.name_english || "").toLowerCase()
      return name && name.split(" ").some((word) => word.length > 2 && q.includes(word))
    })
    setAsking(false)
    if (matches.length === 0) return "No matching entry found."
    return (
      matches
        .map((e) => `${e.name_english} gave ₹${e.amount?.toLocaleString("en-IN") ?? "?"}`)
        .join(". ") + "."
    )
  }

  return (
    <div className="app">
      <h1>ReturnGift 🎁</h1>
      <p>Every gift your family received, searchable.</p>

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