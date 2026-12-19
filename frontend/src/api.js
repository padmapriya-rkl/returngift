// Talks to the ReturnGift backend (API Gateway + Lambda).
// Set VITE_API_URL in frontend/.env, e.g.
//   VITE_API_URL=http://localhost:8000                                    (local)
//   VITE_API_URL=https://abc123.execute-api.ap-south-1.amazonaws.com      (AWS)
const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "")

export const apiConfigured = Boolean(API)

async function call(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

// Shrink phone photos (keeping EXIF rotation) to a small upright JPEG, as base64.
async function toSmallJpegBase64(file, maxSide = 1600) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1]
}

export async function uploadPage(eventId, file) {
  const image = await toSmallJpegBase64(file)
  const data = await call("/upload", { method: "POST", body: JSON.stringify({ eventId, image }) })
  return data.entries
}

export async function listEntries(eventId) {
  const data = await call(`/entries?eventId=${encodeURIComponent(eventId)}`)
  return data.entries
}

export async function updateEntry(eventId, entryId, fields) {
  const data = await call(`/entries/${entryId}`, {
    method: "PUT",
    body: JSON.stringify({ eventId, ...fields }),
  })
  return data.entry
}

export async function deleteEntry(eventId, entryId) {
  await call(`/entries/${entryId}?eventId=${encodeURIComponent(eventId)}`, { method: "DELETE" })
}

export async function askQuestion(eventId, question) {
  const data = await call("/ask", { method: "POST", body: JSON.stringify({ eventId, question }) })
  return data.answer
}
