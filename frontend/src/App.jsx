import { useState } from "react"
import UploadSection from "./UploadSection"
import EntriesTable from "./EntriesTable"
import { mockEntries } from "./mockData"
import "./App.css"

function App() {
  const [eventId, setEventId] = useState("demo-wedding-2026")
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)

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
    </div>
  )
}

export default App