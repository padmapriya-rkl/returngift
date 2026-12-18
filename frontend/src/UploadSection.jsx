import { useState } from "react"

function UploadSection({ eventId, setEventId, onUpload, loading }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)

  function handleFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  return (
    <section className="card">
      <h2>1. Add a page</h2>

      <label>
        Function name
        <input
          type="text"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          placeholder="e.g. priya-wedding-2026"
        />
      </label>

      <label>
        Photo of the gift register page
        <input type="file" accept="image/*" capture="environment" onChange={handleFile} />
      </label>
      <p className="tip">Tip: hold the phone straight above the page, in good light.</p>

      {preview && <img src={preview} alt="Page preview" className="preview" />}

      <button disabled={!file || !eventId || loading} onClick={() => onUpload(file)}>
        {loading ? "Reading page..." : "Read this page"}
      </button>
    </section>
  )
}

export default UploadSection