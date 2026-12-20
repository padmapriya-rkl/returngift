import { useEffect, useRef } from "react"

// Named confirmation for destructive actions. Native <dialog> keeps focus inside and closes on Escape;
// Cancel gets focus first, clicking the backdrop cancels, and the browser returns focus to the trigger.
function ConfirmDialog({ open, title, children, confirmLabel, busy, onConfirm, onCancel }) {
  const ref = useRef(null)
  const cancelRef = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      cancelRef.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) onCancel() }}
      onClick={(e) => { if (e.target === ref.current && !busy) onCancel() }}
    >
      <h2 id="confirm-title">{title}</h2>
      <div className="confirm-body">{children}</div>
      <div className="confirm-actions">
        <button ref={cancelRef} className="ghost hit" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className="danger hit" onClick={onConfirm} aria-busy={busy}>
          {busy ? (<><span className="spinner" />Deleting…</>) : confirmLabel}
        </button>
      </div>
    </dialog>
  )
}

export default ConfirmDialog
