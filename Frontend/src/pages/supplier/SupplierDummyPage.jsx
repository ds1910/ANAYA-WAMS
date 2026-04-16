import { useMemo, useState } from 'react'
import { apiRequest } from '../../auth/apiClient'
import './SupplierDummyPage.css'

function formatJoinedDate(isoValue) {
  const date = new Date(isoValue)

  if (Number.isNaN(date.getTime())) {
    return 'N/A'
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date)
}

function SupplierDummyPage({ currentUser = null, onSessionExpired }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const supplierName = useMemo(
    () => String(currentUser?.name || currentUser?.fullName || 'Supplier').trim(),
    [currentUser],
  )

  const supplierCode = String(currentUser?.supplierCode || 'N/A').trim()
  const supplierEmail = String(currentUser?.email || 'N/A').trim()
  const supplierPhone = String(currentUser?.phone || 'N/A').trim()
  const joinedOn = formatJoinedDate(currentUser?.createdAt)

  const handleLogout = async () => {
    setIsLoggingOut(true)

    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        fallbackMessage: 'Unable to sign out right now.',
      })
    } catch {
      // Force local session reset even if logout request fails.
    } finally {
      setIsLoggingOut(false)

      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }
    }
  }

  return (
    <div className="supplier-dummy-page">
      <main className="supplier-dummy-main">
        <section className="supplier-dummy-hero">
          <p className="supplier-kicker">ANAYA WAMS</p>
          <h1>Supplier Workspace Is Ready</h1>
          <p>
            Supplier login and signup are now active. This is your placeholder dashboard while
            we build the full procurement, material dispatch, and invoice acceptance workflows.
          </p>
          <button
            type="button"
            className="supplier-logout-btn"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
          </button>
        </section>

        <section className="supplier-profile-card" aria-label="Supplier profile summary">
          <h2>Supplier Profile</h2>
          <dl>
            <div>
              <dt>Name</dt>
              <dd>{supplierName}</dd>
            </div>
            <div>
              <dt>Supplier Code</dt>
              <dd>{supplierCode}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{supplierEmail}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{supplierPhone}</dd>
            </div>
            <div>
              <dt>Joined On</dt>
              <dd>{joinedOn}</dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  )
}

export default SupplierDummyPage
