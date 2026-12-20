import { useState } from "react"
import Icon from "./Icon"

const money = (n) => (n != null ? Number(n).toLocaleString("en-IN") : "?")

function EntriesTable({ entries, onSave, onDelete, onPerson }) {
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({ name_english: "", amount: "" })
  const [filter, setFilter] = useState("")

  // Same name and same amount more than once: probably read twice.
  const seen = {}
  for (const e of entries) {
    const k = `${(e.name_english || "").trim().toLowerCase()}|${e.amount}`
    seen[k] = (seen[k] || 0) + 1
  }
  const isDuplicate = (e) => seen[`${(e.name_english || "").trim().toLowerCase()}|${e.amount}`] > 1

  const total = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  const f = filter.trim().toLowerCase()
  const shown = f
    ? entries.filter((e) =>
        [e.name_original, e.name_english, e.gift_item, e.place, e.notes]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(f))
      )
    : entries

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
    <>
      <div className="table-tools">
        <span className="search-icon"><Icon name="search" size={16} /></span>
        <input
          type="search"
          value={filter}
          onChange={(ev) => setFilter(ev.target.value)}
          placeholder="Filter by name, gift or place…"
        />
      </div>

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
          {shown.map((e) =>
            editingId === e.entryId ? (
              <tr key={e.entryId} className="editing">
                <td className="idx">{entries.indexOf(e) + 1}</td>
                <td className="orig" data-label="Written as">{e.name_original}</td>
                <td data-label="Name">
                  <input
                    value={draft.name_english}
                    onChange={(ev) => setDraft({ ...draft, name_english: ev.target.value })}
                    placeholder="Name in English"
                    autoFocus
                  />
                </td>
                <td data-label="Amount (₹)">
                  <input
                    type="number"
                    value={draft.amount}
                    onChange={(ev) => setDraft({ ...draft, amount: ev.target.value })}
                    placeholder="Amount"
                  />
                </td>
                <td className="actions">
                  <button className="small" onClick={() => save(e)}>Save</button>
                  <button className="small ghost" onClick={() => setEditingId(null)}>Cancel</button>
                </td>
              </tr>
            ) : (
              <tr key={e.entryId} className={rowClass(e)}>
                <td className="idx">{entries.indexOf(e) + 1}</td>
                <td className="orig" data-label="Written as">
                  {e.name_original || "?"}
                  {e.script && <span className={`badge ${e.script}`}>{e.script}</span>}
                  {isDuplicate(e) && <span className="badge dup">Possible duplicate</span>}
                </td>
                <td data-label="Name">
                  {e.name_english ? (
                    <button className="link" onClick={() => onPerson(e.name_english)} title="Plan a return gift">
                      {e.name_english}
                    </button>
                  ) : "?"}
                  {(e.notes || e.gift_item || e.place || e.relation) && (
                    <span className="meta">
                      {[e.gift_item && `Gift: ${e.gift_item}`, e.relation, e.place, e.notes]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  )}
                </td>
                <td className="amount" data-label="Amount (₹)">{money(e.amount)}</td>
                <td className="actions">
                  {e.confidence === "high" && <span className="status-ok"><Icon name="check" size={14} /> Read</span>}
                  {e.confidence === "verified" && (
                    <span className="status-fixed"><Icon name="check" size={14} strokeWidth={2.4} /> {e.readBy === "manual" ? "Typed" : "Fixed"}</span>
                  )}
                  {e.confidence !== "high" && e.confidence !== "verified" && (
                    <button className="small warn" onClick={() => startEdit(e)}><Icon name="alert" size={14} /> Check this</button>
                  )}
                  <button
                    className="small ghost remove"
                    title="Remove this entry"
                    onClick={() => window.confirm(`Remove ${e.name_english || "this entry"}?`) && onDelete(e.entryId)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            )
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan="3">{f ? `Showing ${shown.length} of ${entries.length}` : "Total received"}</td>
            <td colSpan="2" className="money">₹{money(f ? shown.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) : total)}</td>
          </tr>
        </tfoot>
      </table>
      {shown.length === 0 && <p className="empty">No entries match “{filter}”.</p>}
    </>
  )
}

export default EntriesTable
