import { useState } from "react"
import Icon from "./Icon"

function UploadSection({ eventId, setEventId, onUpload, loading }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)

  function handleFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function trySample() {
    const blob = await (await fetch(`${import.meta.env.BASE_URL}sample-page.jpg`)).blob()
    const f = new File([blob], "sample-page.jpg", { type: "image/jpeg" })
    setFile(f)
    setPreview(URL.createObjectURL(f))
    if (await onUpload(f)) { setFile(null); setPreview(null) }
  }

  async function handleRead() {
    // Keep the photo if reading failed, so the user can try again.
    if (await onUpload(file)) { setFile(null); setPreview(null) }
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2><span className="num">1</span>Add a page</h2>
        <span className="card-sub">Tamil · Hindi · English, even mixed on one page</span>
      </div>

      {/* v2: the function is chosen on the home page, so the name box only shows when a setter is passed. */}
      {setEventId && (
        <label className="field">
          <span className="field-label">Function name</span>
          <input
            type="text"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            placeholder="e.g. priya-wedding-2026"
          />
        </label>
      )}

      {!preview && (
        <label className="dropzone">
          <input type="file" accept="image/*" capture="environment" onChange={handleFile} />
          <span className="drop-icon"><Icon name="camera" size={30} strokeWidth={1.5} /></span>
          <strong>Take a photo of the register page</strong>
          <small>or tap to choose one from your gallery</small>
        </label>
      )}
      {!preview && (
        <p className="sample-line">
          No register handy?{" "}
          <button className="link" disabled={!eventId.trim() || loading} onClick={trySample}>
            Try a sample page
          </button>
        </p>
      )}

      {preview && (
        <div className={`preview-wrap ${loading ? "reading" : ""}`}>
          <img src={preview} alt="Register page to read" className="preview" />
        </div>
      )}

      <p className="tip"><Icon name="bulb" size={15} /> Hold the phone straight above the page, in good light.</p>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="wide" disabled={!file || !eventId.trim() || loading} onClick={handleRead}>
          {loading ? (<><span className="spinner" />Reading the handwriting…</>) : "Read this page"}
        </button>
        {preview && !loading && (
          <button className="ghost" onClick={() => { setFile(null); setPreview(null) }}>
            Change
          </button>
        )}
      </div>
    </section>
  )
}

export default UploadSection
