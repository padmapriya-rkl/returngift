// Each family function gets its own look. Colours are CSS variables (index.css),
// the top border comes from Decoration.jsx, the icon from Icon.jsx.
export const THEMES = [
  { id: "wedding", label: "Wedding", icon: "rings", badge: "Wedding · Moi · Shagun", occasion: "wedding", example: "priya-wedding-2026" },
  { id: "engagement", label: "Engagement", icon: "ring", badge: "Engagement · Nichayathartham · Sagai", occasion: "engagement", example: "karthik-engagement-2026" },
  { id: "haldi", label: "Haldi", icon: "flower", badge: "Haldi · Mehendi · Sangeet", occasion: "haldi", example: "arun-haldi-2026" },
  { id: "babyshower", label: "Baby shower", icon: "bangles", badge: "Seemantham · Valaikaappu · Godh Bharai", occasion: "baby shower", example: "divya-seemantham-2026" },
  { id: "naming", label: "Naming ceremony", icon: "cradle", badge: "Naming ceremony · Cradle ceremony", occasion: "naming ceremony", example: "baby-naming-2026" },
  { id: "housewarming", label: "Housewarming", icon: "home", badge: "Housewarming · Griha Pravesh · Gruhapravesam", occasion: "housewarming", example: "new-home-2026" },
  { id: "birthday", label: "Birthday", icon: "cake", badge: "Birthday · Sashtiabdapoorthi · 60th", occasion: "birthday function", example: "appa-60th-2026" },
  { id: "anniversary", label: "Anniversary", icon: "heart", badge: "Wedding anniversary · Silver & Golden jubilee", occasion: "anniversary", example: "amma-appa-25th-2026" },
]

export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0]
