import { useState } from "react"

function EntriesTable({ entries, onSave }) {
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({ name_english: "", amount: "" })

  const total = entries.reduce((sum, e) => sum + (e.amount || 0), 0)

  function startEdit(e) {
    setEditingId(e.entryId)
    setDraft({ name_english: e.name_english || "", amount: e.amount ?? "" })
  }

  function save(e) {
    onSave(e.entryId, {
      name_english: draft.name_english.trim(),
      amount: draft.amount === "" ? null : Number(draft.amount),
    })
    setEditingId(null)
  }

  function rowClass(e) {
    if (e.confidence === "verified") return "verified"
    if (e.confidence !== "high") return "unsure"
    return ""
  }

  return (
    <table className="entries">
      <thead>
        <tr>
          <th>#</th>
          <th>Written as</th>
          <th>Name</th>
          <th>Amount (₹)</th>
          <th>Check</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e, i) =>
          editingId === e.entryId ? (
            <tr key={e.entryId} className="editing">
              <td>{i + 1}</td>
              <td>{e.name_original}</td>
              <td>
                <input
                  value={draft.name_english}
                  onChange={(ev) => setDraft({ ...draft, name_english: ev.target.value })}
                />
              </td>
              <td>
                <input
                  type="number"
                  value={draft.amount}
                  onChange={(ev) => setDraft({ ...draft, amount: ev.target.value })}
                />
              </td>
              <td>
                <button className="small" onClick={() => save(e)}>Save</button>
                <button className="small secondary" onClick={() => setEditingId(null)}>Cancel</button>
              </td>
            </tr>
          ) : (
            <tr key={e.entryId} className={rowClass(e)}>
              <td>{i + 1}</td>
              <td>{e.name_original}</td>
              <td>
                {e.name_english || "?"} {e.notes && <small>({e.notes})</small>}
                {e.gift_item && <div><small>🎁 {e.gift_item}</small></div>}
              </td>
              <td>{e.amount != null ? e.amount.toLocaleString("en-IN") : "?"}</td>
              <td>
                {e.confidence === "high" && "✅"}
                {e.confidence === "verified" && "✔️ Fixed"}
                {e.confidence !== "high" && e.confidence !== "verified" && (
                  <button className="small warn" onClick={() => startEdit(e)}>⚠️ Review</button>
                )}
              </td>
            </tr>
          )
        )}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan="3">Total</td>
          <td colSpan="2">₹{total.toLocaleString("en-IN")}</td>
        </tr>
      </tfoot>
    </table>
  )
}

export default EntriesTable