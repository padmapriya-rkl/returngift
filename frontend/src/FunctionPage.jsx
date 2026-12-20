import { useEffect, useState } from "react"
import UploadSection from "./UploadSection"
import EntriesTable from "./EntriesTable"
import AskSection from "./AskSection"
import ReturnPlanner from "./ReturnPlanner"
import ConfirmDialog from "./ConfirmDialog"
import ManualEntryForm from "./ManualEntryForm"
import Icon from "./Icon"
import { Confetti } from "./Celebration"
import { themeById } from "./themes"
import { rupees, themeIdFor, typeInfo, typeLabelOf } from "./themes-extra"
import { addEntry, askQuestion, deleteEntry, deleteFunction, getFunction, listEntries, updateEntry, uploadPage } from "./api"

// Pattern 2 — Detail / Record: one function and its gift register.
// Below the header this is the same screen as ReturnGift v1, scoped to this function.
function FunctionPage({ functionId, onTheme, onBack }) {
  const [fn, setFn] = useState(null)
  const [missing, setMissing] = useState(false)
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState("")
  const [person, setPerson] = useState(null)
  const [burst, setBurst] = useState(0)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Load the function and its entries.
  useEffect(() => {
    let alive = true
    Promise.all([getFunction(functionId), listEntries(functionId)])
      .then(([f, items]) => { if (alive) { setFn(f); setEntries(items) } })
      .catch((e) => { if (!alive) return; if (e.status === 404) setMissing(true); else setError(e.message) })
    return () => { alive = false }
  }, [functionId])

  // The page takes the colours of this function's type (wedding, haldi, housewarming...).
  useEffect(() => {
    if (fn) onTheme(themeIdFor(fn.type))
  }, [fn, onTheme])
  useEffect(() => () => onTheme(null), [onTheme])

  async function handleUpload(file) {
    setLoading(true)
    setError("")
    try {
      const data = await uploadPage(functionId, file)
      setEntries((prev) => [...prev, ...data.entries])
      setFn(data.function)
      setBurst((b) => b + 1)
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setLoading(false)
    }
  }

  // Typed by hand: errors show inside the form, so it can be retried without losing what was typed.
  async function handleAddEntry(fields) {
    const data = await addEntry(functionId, fields)
    setEntries((prev) => [...prev, data.entry])
    setFn(data.function)
    return data.entry
  }

  async function handleSave(entryId, fields) {
    setError("")
    setEntries((prev) => prev.map((e) => (e.entryId === entryId ? { ...e, ...fields, confidence: "verified" } : e)))
    try {
      const data = await updateEntry(functionId, entryId, fields)
      setFn(data.function)
    } catch (e) {
      setError(`Could not save the fix: ${e.message}`)
    }
  }

  async function handleDelete(entryId) {
    setError("")
    const removed = entries.find((e) => e.entryId === entryId)
    setEntries((prev) => prev.filter((e) => e.entryId !== entryId))
    try {
      const data = await deleteEntry(functionId, entryId)
      setFn(data.function)
    } catch (e) {
      setError(`Could not remove the entry: ${e.message}`)
      if (removed) setEntries((prev) => [...prev, removed])
    }
  }

  async function handleAsk(question) {
    setAsking(true)
    setError("")
    try {
      return await askQuestion(functionId, question)
    } catch (e) {
      setError(e.message)
      return ""
    } finally {
      setAsking(false)
    }
  }

  async function handleDeleteFunction() {
    if (deleting) return
    setDeleting(true)
    try {
      await deleteFunction(functionId)
      setConfirmOpen(false)
      onBack()
    } catch (e) {
      setDeleting(false)
      setConfirmOpen(false)
      setError(`Could not delete the function: ${e.message}`)
    }
  }

  if (missing) {
    return (
      <main className="page">
        <section className="card empty-state" aria-labelledby="missing-title">
          <h2 id="missing-title">This function isn't in your list</h2>
          <p>It may have been deleted, or it belongs to another Google account.</p>
          <a className="button-link hit" href="#/">Go to your functions</a>
        </section>
      </main>
    )
  }

  const theme = themeById(themeIdFor(fn?.type))
  const kind = typeInfo(fn?.type)
  const kindLabel = typeLabelOf(fn)
  const total = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const toReview = entries.filter((e) => e.confidence !== "high" && e.confidence !== "verified").length
  const pageCount = Number(fn?.pageCount) || 0
  const geminiUsed = entries.some((e) => e.readBy === "gemini")

  return (
    <main className="page">
      {burst > 0 && <Confetti key={burst} />}

      <nav className="record-bar" aria-label="Breadcrumb">
        <a className="back-link" href="#/"><Icon name="chevron-left" size={18} /> Your functions</a>
        {fn && (
          <button className="danger-ghost hit" onClick={() => setConfirmOpen(true)}>Delete function</button>
        )}
      </nav>

      <header className="hero">
        <span className="hero-badge">{theme.badge}</span>
        <div className="hero-mark"><Icon name={kind.icon} size={34} strokeWidth={1.4} /></div>
        <h1>{fn ? fn.name : "Loading…"}</h1>
        <p>
          {fn && (entries.length === 0
            ? `${kindLabel}. Add a photo of the first register page, or type the gifts in, to start this function's gift list.`
            : `${kindLabel} · ${entries.length} ${entries.length === 1 ? "entry" : "entries"} · ${rupees(total)} received`)}
        </p>
        <div className="steps">
          <span className="step-pill"><b>1</b>Photo of a page</span>
          <span className="step-pill"><b>2</b>AI reads the handwriting</span>
          <span className="step-pill"><b>3</b>Ask who gave what</span>
        </div>
      </header>

      {error && <div className="banner error" role="alert"><Icon name="alert" size={16} /> {error}</div>}
      {geminiUsed && (
        <div className="banner demo">
          Some pages here were read with Google Gemini as a stand-in while AWS finishes enabling Amazon Bedrock for our new account.
        </div>
      )}

      {fn && <UploadSection eventId={functionId} onUpload={handleUpload} loading={loading} />}
      {fn && <ManualEntryForm onAdd={handleAddEntry} />}

      {loading && (
        <section className="card skeleton-card" aria-label="Reading the page">
          <p className="skeleton-title">Reading the handwriting… this takes about 20 seconds</p>
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton-row" />)}
        </section>
      )}

      {entries.length > 0 && (
        <div className="stats">
          <div className="stat"><div className="label">Entries</div><div className="value">{entries.length}</div></div>
          <div className="stat money"><div className="label">Total received</div><div className="value">{rupees(total)}</div></div>
          <div className="stat review"><div className="label">To check</div><div className="value">{toReview}</div></div>
        </div>
      )}

      {entries.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2><span className="num">2</span>Check the entries</h2>
            <span className="card-sub">Yellow rows were hard to read: tap “Check this”. Tap a name to plan a return gift.</span>
          </div>
          <EntriesTable entries={entries} onSave={handleSave} onDelete={handleDelete} onPerson={setPerson} />
        </section>
      )}

      {entries.length > 0 && <AskSection onAsk={handleAsk} loading={asking} entries={entries} occasion={kindLabel.toLowerCase()} />}

      <ReturnPlanner person={person} entries={entries} onClose={() => setPerson(null)} />

      <p className="footer">
        Built on AWS · Amazon Bedrock (Claude) · Lambda · API Gateway · DynamoDB · S3{geminiUsed && " · Google Gemini (temporary stand-in)"}
      </p>

      {fn && (
        <ConfirmDialog
          open={confirmOpen}
          title={`Delete function "${fn.name}"?`}
          confirmLabel="Delete function"
          busy={deleting}
          onConfirm={handleDeleteFunction}
          onCancel={() => setConfirmOpen(false)}
        >
          <p>
            This permanently removes its {entries.length} gift {entries.length === 1 ? "entry" : "entries"}
            {pageCount > 0 && ` and ${pageCount} page ${pageCount === 1 ? "photo" : "photos"}`}. You can't undo this.
          </p>
        </ConfirmDialog>
      )}
    </main>
  )
}

export default FunctionPage
