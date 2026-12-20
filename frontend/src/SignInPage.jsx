import { useState } from "react"
import Icon from "./Icon"
import { firebaseConfigured, signInWithGoogle } from "./firebase"

// Pattern 3 — Form (auth): one centered card, one action, no app chrome.
function SignInPage({ theme }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function handleSignIn() {
    if (busy) return
    setBusy(true)
    setError("")
    try {
      await signInWithGoogle()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="card auth-card" aria-labelledby="auth-title">
        <span className="hero-badge" key={`b-${theme.id}`}>{theme.badge}</span>
        <div className="hero-mark" key={theme.id}><Icon name={theme.icon} size={30} strokeWidth={1.4} /></div>
        <h1 id="auth-title">ReturnGift</h1>
        <p className="auth-lead">
          Keep a gift register for every family function, and know what to give back.
        </p>
        <button className="wide hit" onClick={handleSignIn} aria-busy={busy}>
          {busy ? (<><span className="spinner" />Opening Google…</>) : "Continue with Google"}
        </button>
        {error && <p className="error-text auth-error" role="alert">{error}</p>}
        {!firebaseConfigured && !error && (
          <p className="error-text auth-error">Google sign-in isn't set up for this copy of ReturnGift yet.</p>
        )}
        <p className="auth-note">Your functions and gift entries are private to your Google account.</p>
      </section>
      <p className="footer">Built on AWS · Amazon Bedrock · Lambda · API Gateway · DynamoDB · S3 · Firebase sign-in</p>
    </main>
  )
}

export default SignInPage
