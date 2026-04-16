function DealerHeader({ onLogout, isLoggingOut = false }) {
  return (
    <header className="dealer-header">
      <div className="dealer-brand-wrap">
        <p className="dealer-brand">ANAYA WAMS</p>
        <p className="dealer-subtitle">Dealer Order Console</p>
      </div>

      <div className="dealer-header-actions">
        <span className="dealer-status-pill">Live Catalog</span>
        {typeof onLogout === 'function' ? (
          <button
            type="button"
            className="dealer-logout-btn"
            onClick={onLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        ) : null}
      </div>
    </header>
  )
}

export default DealerHeader
