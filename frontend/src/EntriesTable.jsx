function EntriesTable({ entries }) {
  const total = entries.reduce((sum, e) => sum + (e.amount || 0), 0)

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
        {entries.map((e, i) => (
          <tr key={e.entryId} className={e.confidence === "high" ? "" : "unsure"}>
            <td>{i + 1}</td>
            <td>{e.name_original}</td>
            <td>{e.name_english || "?"} {e.notes && <small>({e.notes})</small>}</td>
            <td>{e.amount != null ? e.amount.toLocaleString("en-IN") : "?"}</td>
            <td>{e.confidence === "high" ? "✅" : "⚠️ Review"}</td>
          </tr>
        ))}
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