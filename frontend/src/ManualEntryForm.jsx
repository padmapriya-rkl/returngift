import { useRef, useState } from "react"
import Icon from "./Icon"
import { rupees } from "./themes-extra"

const EMPTY = { name: "", amount: "", name_english: "", gift_item: "", place: "" }
const LATIN = /^[\p{Script=Latin}\s.'’-]*$/u

const problems = {
  name: (v) => (v.trim() ? "" : "Enter the name of the person who gave the gift."),
  amount: (v) => (!v.trim() || /\d/.test(v) ? "" : "Enter the amount in numbers, for example 1001."),
}

// Type a gift in by hand: for cash given in hand, or a line the scan couldn't read.
// The photo scan above stays the main way to add a whole page.
function ManualEntryForm({ onAdd }) {
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [serverError, setServerError] = useState("")
  const [lastAdded, setLastAdded] = useState(null)
  const nameRef = useRef(null)
  const amountRef = useRef(null)

  const needsEnglishName = form.name.trim() !== "" && !LATIN.test(form.name.trim())

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }))
  }
  const blur = (key) => problems[key] && setErrors((e) => ({ ...e, [key]: problems[key](form[key]) }))
  const focus = (key) => errors[key] && setErrors((e) => ({ ...e, [key]: "" }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving) return
    const found = { name: problems.name(form.name), amount: problems.amount(form.amount) }
    const first = found.name ? nameRef : found.amount ? amountRef : null
    if (first) {
      first.current?.focus()
      setErrors(found)
      return
    }
    setSaving(true)
    setServerError("")
    try {
      const entry = await onAdd({
        name: form.name.trim(),
        amount: form.amount.trim(),
        name_english: needsEnglishName ? form.name_english.trim() : "",
        gift_item: form.gift_item.trim(),
        place: form.place.trim(),
      })
      setLastAdded(entry)
      setForm(EMPTY)
      setErrors({})
      nameRef.current?.focus() // ready for the next gift
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="card" aria-labelledby="type-entry-title">
      <div className="card-head">
        <h2 id="type-entry-title">Type an entry</h2>
        <span className="card-sub">For a gift given in hand, or a line the scan couldn't read.</span>
      </div>
      <form className="entry-form" onSubmit={handleSubmit} noValidate>
        <div className="entry-grid">
          <div className="field">
            <label className="field-label" htmlFor="me-name">Name</label>
            <input
              ref={nameRef} id="me-name" type="text" autoComplete="off" maxLength={80} required
              value={form.name}
              aria-invalid={errors.name ? "true" : undefined}
              aria-describedby="me-name-hint"
              onChange={(e) => set("name", e.target.value)}
              onBlur={() => blur("name")} onFocus={() => focus("name")}
            />
            {errors.name
              ? <p id="me-name-hint" className="error-text" role="alert">{errors.name}</p>
              : <p id="me-name-hint" className="field-help">As written, in any language.</p>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="me-amount">Amount (₹)</label>
            <input
              ref={amountRef} id="me-amount" type="text" inputMode="numeric" autoComplete="off" maxLength={20}
              value={form.amount}
              aria-invalid={errors.amount ? "true" : undefined}
              aria-describedby="me-amount-hint"
              onChange={(e) => set("amount", e.target.value)}
              onBlur={() => blur("amount")} onFocus={() => focus("amount")}
            />
            {errors.amount
              ? <p id="me-amount-hint" className="error-text" role="alert">{errors.amount}</p>
              : <p id="me-amount-hint" className="field-help">Leave empty if they gave a gift instead.</p>}
          </div>

          {needsEnglishName && (
            <div className="field">
              <label className="field-label" htmlFor="me-english">Name in English (optional)</label>
              <input
                id="me-english" type="text" autoComplete="off" maxLength={80}
                value={form.name_english}
                onChange={(e) => set("name_english", e.target.value)}
              />
              <p className="field-help">Helps when you search or ask about them later.</p>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="me-gift">Gift item (optional)</label>
            <input
              id="me-gift" type="text" autoComplete="off" maxLength={60}
              value={form.gift_item}
              onChange={(e) => set("gift_item", e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="me-place">Place (optional)</label>
            <input
              id="me-place" type="text" autoComplete="off" maxLength={60}
              value={form.place}
              onChange={(e) => set("place", e.target.value)}
            />
          </div>
        </div>

        {serverError && <p className="error-text" role="alert">{serverError}</p>}

        <div className="entry-actions">
          <button type="submit" className="hit with-icon" aria-busy={saving}>
            {saving ? (<><span className="spinner" />Adding…</>) : (<><Icon name="plus" size={18} /> Add entry</>)}
          </button>
          <span className="added-note" role="status">
            {lastAdded && (
              <><Icon name="check" size={16} /> Added {lastAdded.name_english || lastAdded.name_original}
                {lastAdded.amount != null && ` · ${rupees(lastAdded.amount)}`}</>
            )}
          </span>
        </div>
      </form>
    </section>
  )
}

export default ManualEntryForm
