// Google sign-in through Firebase Authentication.
// Set these in frontend/.env (values from Firebase console > Project settings > Your apps):
//   VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID
// The Firebase web API key only identifies the project; it is safe in browser code.
import { initializeApp } from "firebase/app"
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth"

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const firebaseConfigured = Boolean(config.apiKey && config.projectId)

// Local development only: VITE_DEV_USER=someone skips Google and sends an X-Debug-User header,
// which backend/local_server.py (fake mode) accepts. Production builds ignore it.
export const devUser = import.meta.env.DEV ? import.meta.env.VITE_DEV_USER || "" : ""

const auth = firebaseConfigured && !devUser ? getAuth(initializeApp(config)) : null

export function watchUser(callback) {
  if (devUser) {
    callback({ uid: devUser, displayName: "Local tester", email: "", photoURL: null })
    return () => {}
  }
  if (!auth) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(auth, callback)
}

const MESSAGES = {
  "auth/popup-closed-by-user": "The Google window closed before sign-in finished. Try again.",
  "auth/cancelled-popup-request": "The Google window closed before sign-in finished. Try again.",
  "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups for this site, then try again.",
  "auth/network-request-failed": "Can't reach Google right now. Check your internet connection and try again.",
  "auth/unauthorized-domain": "Google sign-in isn't switched on for this web address yet.",
}

export async function signInWithGoogle() {
  if (!auth) throw new Error("Google sign-in isn't set up for this copy of ReturnGift yet.")
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: "select_account" })
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    throw new Error(MESSAGES[e.code] || "Couldn't sign in with Google. Try again.", { cause: e })
  }
}

export async function signOutUser() {
  if (auth) await signOut(auth)
}

export async function idToken() {
  return auth?.currentUser ? auth.currentUser.getIdToken() : null
}
