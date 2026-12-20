import { useEffect, useRef, useState } from "react"
import Icon from "./Icon"
import { createFunction } from "./api"
import { FUNCTION_TYPES, resolveType } from "./themes-extra"

const nameProblem = (v) => (v.trim() ? "" : "Give the function a name, for example Priya's wedding.")

// Slide-over (two fields, under ten seconds). The draft lives in the parent, so closing and
// reopening the panel keeps what was typed.
function NewFunctionPanel({ open, draft, setDraft, onClose, onCreated }) {
  const ref = useRef(null)
  const nameRef = useRef(null)
  const [nameError, setNameError] = useState("")
  const [serverError, setServerError] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      setNameError("")
      setServerError("")
      dialog.showModal()
      nameRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving) return
    const problem = nameProblem(draft.name)
    if (problem) {
      nameRef.current?.focus()
      setNameError(problem)
      return
    }
    setSaving(true)
    setServerError("")
    try {
      const created = await createFunction({ name: draft.name.trim(), ...resolveType(draft.type, draft.typeLabel) })
      onCreated(created)
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className="slide-over"
      aria-labelledby="new-fn-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      <form className="slide-body" onSubmit={handleSubmit} noValidate>
        <div className="slide-head">
          <h2 id="new-fn-title">New function</h2>
          <button type="button" className="icon-btn hit" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </div>
        <p className="slide-lead">Each function gets its own gift register. You can add pages to it next.</p>

        <div className="field">
          <label className="field-label" htmlFor="new-fn-name">Function name</label>
          <input
            ref={nameRef}
            id="new-fn-name"
            type="text"
            autoComplete="off"
            maxLength={80}
            required
            value={draft.name}
            aria-invalid={nameError ? "true" : undefined}
            aria-describedby="new-fn-name-hint"
            onChange={(e) => { setDraft({ ...draft, name: e.target.value }); if (nameError) setNameError("") }}
            onFocus={() => { if (nameError) setNameError("") }}
            onBlur={() => setNameError(nameProblem(draft.name))}
          />
          {nameError ? (
            <p id="new-fn-name-hint" className="error-text" role="alert">{nameError}</p>
          ) : (
            <p id="new-fn-name-hint" className="field-help">For example, Priya's wedding or Our new home.</p>
          )}
        </div>

        <fieldset className="type-field">
          <legend className="field-label">Type of function</legend>
          <div className="type-options">
            {FUNCTION_TYPES.map((t) => (
              <label key={t.id} className={`type-option ${draft.type === t.id ? "active" : ""}`}>
                <input
                  type="radio"
                  name="new-fn-type"
                  value={t.id}
                  className="visually-hidden"
                  checked={draft.type === t.id}
                  onChange={() => setDraft({ ...draft, type: t.id })}
                />
                <Icon name={t.icon} size={16} />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>

        {draft.type === "other" && (
          <div className="field type-label-field">
            <label className="field-label" htmlFor="new-fn-type-label">What is the function called? (optional)</label>
            <input
              id="new-fn-type-label"
              type="text"
              autoComplete="off"
              maxLength={40}
              value={draft.typeLabel || ""}
              aria-describedby="new-fn-type-label-hint"
              onChange={(e) => setDraft({ ...draft, typeLabel: e.target.value })}
            />
            <p id="new-fn-type-label-hint" className="field-help">For example Seemantham, Upanayanam or Retirement. Leave empty to call it Other.</p>
          </div>
        )}

        {serverError && <p className="error-text" role="alert">{serverError}</p>}

        <div className="slide-actions">
          <button type="button" className="ghost hit" onClick={onClose}>Cancel</button>
          <button type="submit" className="hit" aria-busy={saving}>
            {saving ? (<><span className="spinner" />Creating…</>) : "Create function"}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default NewFunctionPanel
