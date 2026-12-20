import { useCallback, useEffect, useState } from "react"
import SignInPage from "./SignInPage"
import AppHeader from "./AppHeader"
import HomePage from "./HomePage"
import FunctionPage from "./FunctionPage"
import Decoration from "./Decoration"
import Celebration from "./Celebration"
import { THEMES, themeById } from "./themes"
import { signOutUser, watchUser } from "./firebase"
import "./App.css"
import "./v2.css"

// Routes live in the URL hash so refresh and the back button work on static hosting:
//   #/          your functions (home)
//   #/f/<id>    one function's gift register
function parseHash() {
  const m = window.location.hash.match(/^#\/f\/([A-Za-z0-9-]{1,64})$/)
  return m ? { name: "function", id: m[1] } : { name: "home" }
}

function useHashRoute() {
  const [route, setRoute] = useState(parseHash)
  useEffect(() => {
    const onChange = () => { setRoute(parseHash()); window.scrollTo(0, 0) }
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
  }, [])
  return route
}

function App() {
  const [user, setUser] = useState(undefined) // undefined while Firebase checks the saved sign-in
  const route = useHashRoute()
  const [cycle, setCycle] = useState(0)
  const [functionTheme, setFunctionTheme] = useState(null)

  useEffect(() => watchUser(setUser), [])

  // The sign-in page keeps v1's slow tour through the function themes.
  const signedOut = user === null
  useEffect(() => {
    if (!signedOut || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => setCycle((i) => (i + 1) % THEMES.length), 4500)
    return () => clearInterval(timer)
  }, [signedOut])

  // Signed in: your functions use the wedding colours, a function page uses its own type's colours.
  const themeId = signedOut ? THEMES[cycle].id : functionTheme || "wedding"
  useEffect(() => {
    document.documentElement.dataset.theme = themeId
  }, [themeId])

  const onTheme = useCallback((id) => setFunctionTheme(id), [])
  const openFunction = useCallback((id) => { window.location.hash = `#/f/${id}` }, [])
  const goHome = useCallback(() => { window.location.hash = "#/" }, [])

  async function handleSignOut() {
    await signOutUser()
    window.location.hash = "#/"
  }

  return (
    <>
      <Celebration theme={themeId} key={`c-${themeId}`} />
      <Decoration theme={themeId} key={themeId} />
      {user === undefined && <div className="app" aria-busy="true" />}
      {user === null && <div className="app"><SignInPage theme={themeById(themeId)} /></div>}
      {user && (
        <>
          <AppHeader user={user} onSignOut={handleSignOut} />
          <div className="app">
            {route.name === "function"
              ? <FunctionPage key={route.id} functionId={route.id} onTheme={onTheme} onBack={goHome} />
              : <HomePage onOpen={openFunction} />}
          </div>
        </>
      )}
    </>
  )
}

export default App
