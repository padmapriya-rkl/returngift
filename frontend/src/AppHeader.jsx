import Icon from "./Icon"

// App chrome for signed-in pages: brand on the left, the Google account on the right.
function AppHeader({ user, onSignOut }) {
  const name = user.displayName || user.email || "Signed in"
  return (
    <header className="app-bar">
      <a className="brand" href="#/" aria-label="ReturnGift, your functions">
        <span className="brand-mark"><Icon name="gift" size={18} /></span>
        <span>ReturnGift</span>
      </a>
      <div className="account">
        {user.photoURL && (
          <img className="avatar" src={user.photoURL} alt="" width="32" height="32" referrerPolicy="no-referrer" />
        )}
        <span className="account-name">{name}</span>
        <button className="ghost hit" onClick={onSignOut}>Sign out</button>
      </div>
    </header>
  )
}

export default AppHeader
