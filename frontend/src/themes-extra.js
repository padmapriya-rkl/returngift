import { THEMES } from "./themes"

// The type picker on "New function": the eight festive themes plus a plain "Other".
export const FUNCTION_TYPES = [
  ...THEMES.map((t) => ({ id: t.id, label: t.label, icon: t.icon })),
  { id: "other", label: "Other", icon: "gift" },
]

export const typeInfo = (id) => FUNCTION_TYPES.find((t) => t.id === id) || FUNCTION_TYPES[FUNCTION_TYPES.length - 1]

// What to call a function's type: the family's own words for "Other" functions (e.g. Seemantham).
export const typeLabelOf = (f) => (f?.type === "other" && f?.typeLabel) || typeInfo(f?.type).label

// A typed type that matches a listed one ("housewarming") uses that type and its colours.
export function resolveType(type, label) {
  const typed = (label || "").trim()
  if (type !== "other" || !typed) return { type, typeLabel: null }
  const known = FUNCTION_TYPES.find((t) => t.id !== "other" && t.label.toLowerCase() === typed.toLowerCase())
  return known ? { type: known.id, typeLabel: null } : { type: "other", typeLabel: typed }
}

// "Other" functions use the wedding colours.
export const themeIdFor = (type) => (THEMES.some((t) => t.id === type) ? type : "wedding")

export const rupees = (n) => `₹${(Number(n) || 0).toLocaleString("en-IN")}`

export function shortDate(iso) {
  if (!iso) return ""
  const d = new Date(iso.split("#")[0])
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
}
