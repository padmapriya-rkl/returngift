// Talks to the ReturnGift v2 backend (API Gateway + Lambda). Every request carries the
// signed-in user's Firebase ID token; API Gateway checks it before Lambda runs.
// Set VITE_API_URL in frontend/.env, e.g.
//   VITE_API_URL=http://localhost:8000                                       (local)
//   VITE_API_URL=https://abc123.execute-api.ap-southeast-2.amazonaws.com     (AWS)
import { devUser, idToken } from "./firebase"

const API = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "")

export const apiConfigured = Boolean(API)

async function call(path, options = {}) {
  const headers = { "Content-Type": "application/json" }
  if (devUser) {
    headers["X-Debug-User"] = devUser
  } else {
    const token = await idToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  let res
  try {
    res = await fetch(`${API}${path}`, { ...options, headers })
  } catch {
    throw new Error("Can't reach ReturnGift right now. Check your internet connection and try again.")
  }
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Error("Your sign-in has expired. Sign out and sign in again to continue.")
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Something went wrong (${res.status}). Try again.`)
    err.status = res.status
    throw err
  }
  return data
}

const fn = (id) => `/functions/${encodeURIComponent(id)}`
const json = (method, body) => ({ method, body: JSON.stringify(body) })

// Functions (wedding, housewarming, ...): each one has its own gift register.
export const listFunctions = async () => (await call("/functions")).functions
export const createFunction = async (fields) => (await call("/functions", json("POST", fields))).function
export const getFunction = async (id) => (await call(fn(id))).function
export const deleteFunction = (id) => call(fn(id), { method: "DELETE" })

// Entries inside one function.
export const listEntries = async (id) => (await call(`${fn(id)}/entries`)).entries
// A gift typed in by hand. Returns {entry, function}.
export const addEntry = (id, fields) => call(`${fn(id)}/entries`, json("POST", fields))
export const updateEntry = (id, entryId, fields) => call(`${fn(id)}/entries/${entryId}`, json("PUT", fields))
export const deleteEntry = (id, entryId) => call(`${fn(id)}/entries/${entryId}`, { method: "DELETE" })
export const askQuestion = async (id, question) => (await call(`${fn(id)}/ask`, json("POST", { question }))).answer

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

// Returns {entries, function} so the page can update its totals.
export async function uploadPage(id, file) {
  const image = await toSmallJpegBase64(file)
  return call(`${fn(id)}/upload`, json("POST", { image }))
}
