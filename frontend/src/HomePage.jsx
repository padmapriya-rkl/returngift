import { useEffect, useMemo, useRef, useState } from "react"
import Icon from "./Icon"
import NewFunctionPanel from "./NewFunctionPanel"
import { listFunctions } from "./api"
import { FUNCTION_TYPES, rupees, shortDate, typeInfo, typeLabelOf } from "./themes-extra"

const PAGE_SIZE = 20
const EMPTY_DRAFT = { name: "", type: "wedding", typeLabel: "" }

// Pattern 1 — List / Index: the signed-in family's functions.
function HomePage({ onOpen }) {
  const [functions, setFunctions] = useState(null) // null while loading
  const [error, setError] = useState("")
  const [query, setQuery] = useState("")
  const [type, setType] = useState("")
  const [sort, setSort] = useState({ key: "createdAt", dir: "desc" })
  const [page, setPage] = useState(0)
  const [panelOpen, setPanelOpen] = useState(false)
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const searchRef = useRef(null)

  useEffect(() => {
    let alive = true
    listFunctions()
      .then((items) => alive && setFunctions(items))
      .catch((e) => { if (alive) { setError(e.message); setFunctions([]) } })
    return () => { alive = false }
  }, [])

  // "/" jumps to search, like most lists.
  useEffect(() => {
    function onKey(e) {
      const tag = document.activeElement?.tagName
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag) && !document.querySelector("dialog[open]")) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = (functions || []).filter((f) =>
      (!type || f.type === type) &&
      (!q || `${f.name} ${f.place || ""} ${f.typeLabel || ""}`.toLowerCase().includes(q)))
    const dir = sort.dir === "asc" ? 1 : -1
    return rows.sort((a, b) =>
      sort.key === "name" ? dir * a.name.localeCompare(b.name) : dir * (a.createdAt || "").localeCompare(b.createdAt || ""))
  }, [functions, query, type, sort])

  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const pageRows = shown.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const filtered = Boolean(query.trim() || type)

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }))
  }
  const ariaSort = (key) => (sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none")
  const sortMark = (key) => (sort.key === key ? (sort.dir === "asc" ? " ↑" : " ↓") : "")
  const clearFilters = () => { setQuery(""); setType(""); setPage(0) }

  function handleCreated(created) {
    setPanelOpen(false)
    setDraft(EMPTY_DRAFT)
    setFunctions((prev) => [created, ...(prev || [])])
    onOpen(created.functionId)
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Your functions</h1>
          <p className="page-lead">Each function keeps its own gift register. Open one to add pages, check entries and plan return gifts.</p>
        </div>
        <button className="hit with-icon" onClick={() => setPanelOpen(true)}>
          <Icon name="plus" size={18} /> New function
        </button>
      </div>

      {error && <div className="banner error" role="alert"><Icon name="alert" size={16} /> {error}</div>}

      <section className="card list-card" aria-label="Your functions">
        <div className="list-toolbar">
          <div className="search-field">
            <label className="field-label" htmlFor="fn-search">Search</label>
            <div className="search-box">
              <span className="search-icon"><Icon name="search" size={16} /></span>
              <input
                ref={searchRef}
                id="fn-search"
                type="search"
                placeholder="Function name, type or place"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0) }}
              />
            </div>
          </div>
          <div className="filter-field">
            <label className="field-label" htmlFor="fn-type">Type</label>
            <select id="fn-type" value={type} onChange={(e) => { setType(e.target.value); setPage(0) }}>
              <option value="">All types</option>
              {FUNCTION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
        </div>
        {filtered && (
          <div className="active-filters">
            {query.trim() && <span className="filter-chip">Search: {query.trim()}</span>}
            {type && <span className="filter-chip">Type: {typeInfo(type).label}</span>}
            <button className="link hit" onClick={clearFilters}>Clear all</button>
          </div>
        )}

        <div className="table-scroll">
          <table className="fn-table">
            <thead>
              <tr>
                <th aria-sort={ariaSort("name")}>
                  <button className="sort-btn" onClick={() => toggleSort("name")}>Function{sortMark("name")}</button>
                </th>
                <th className="col-type">Type</th>
                <th className="col-added" aria-sort={ariaSort("createdAt")}>
                  <button className="sort-btn" onClick={() => toggleSort("createdAt")}>Added{sortMark("createdAt")}</button>
                </th>
                <th className="num">Entries</th>
                <th className="num">Total received</th>
                <th className="col-open"><span className="visually-hidden">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {functions === null && [0, 1, 2].map((i) => (
                <tr key={`s${i}`} aria-hidden="true"><td colSpan={6}><div className="skeleton-row" /></td></tr>
              ))}

              {functions !== null && functions.length === 0 && !error && (
                <tr><td colSpan={6}>
                  <div className="empty-state">
                    <h2>No functions yet</h2>
                    <p>Add your first function, like a wedding or a housewarming, to start its own gift register.</p>
                    <button className="hit with-icon" onClick={() => setPanelOpen(true)}><Icon name="plus" size={18} /> New function</button>
                  </div>
                </td></tr>
              )}

              {functions !== null && functions.length > 0 && shown.length === 0 && (
                <tr><td colSpan={6}>
                  <div className="empty-state">
                    <h2>No functions match</h2>
                    <p>Try another name or type, or clear the filters to see every function.</p>
                    <div className="empty-actions">
                      <button className="ghost hit" onClick={clearFilters}>Clear all filters</button>
                      <button className="hit with-icon" onClick={() => setPanelOpen(true)}><Icon name="plus" size={18} /> New function</button>
                    </div>
                  </div>
                </td></tr>
              )}

              {pageRows.map((f) => {
                const t = typeInfo(f.type)
                return (
                  <tr key={f.functionId} className="fn-row" onClick={() => onOpen(f.functionId)}>
                    <td>
                      <a className="fn-name" href={`#/f/${f.functionId}`} onClick={(e) => e.stopPropagation()}>{f.name}</a>
                      {f.place && <span className="fn-sub">{f.place}</span>}
                    </td>
                    <td className="col-type"><span className="fn-type"><Icon name={t.icon} size={16} /> {typeLabelOf(f)}</span></td>
                    <td className="col-added">{shortDate(f.createdAt)}</td>
                    <td className="num">{Number(f.entryCount) || 0}</td>
                    <td className="num money">{rupees(f.totalAmount)}</td>
                    <td className="col-open"><Icon name="chevron-right" size={18} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>
            {shown.length === 0 ? "No functions to show" : `Showing ${current * PAGE_SIZE + 1}–${current * PAGE_SIZE + pageRows.length} of ${shown.length}`}
          </span>
          <div className="pager-buttons">
            <button className="ghost hit" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
            <button className="ghost hit" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      </section>

      <NewFunctionPanel
        open={panelOpen}
        draft={draft}
        setDraft={setDraft}
        onClose={() => setPanelOpen(false)}
        onCreated={handleCreated}
      />
    </main>
  )
}

export default HomePage
