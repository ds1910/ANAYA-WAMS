import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, apiRequest } from '../../auth/apiClient'
import { fetchSupplierRequests } from '../../procurement/procurementClient'
import './SupplierProcurementPage.css'

const REQUEST_SCOPE_OPTIONS = [
  { value: 'current', label: 'Current Requests' },
  { value: 'past', label: 'Past Requests' },
  { value: 'all', label: 'All' },
]

const REQUEST_STORAGE_KEY = 'wams.supplier.selectedRequestId'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
})

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function formatDate(value) {
  if (!value) {
    return 'N/A'
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return 'N/A'
  }

  return DATE_FORMATTER.format(parsed)
}

function formatCurrency(value) {
  return CURRENCY_FORMATTER.format(Number(value || 0))
}

function buildDecisionMessage(status, remark) {
  if (status === 'APPROVED') {
    return remark || 'Admin approved this quotation.'
  }

  if (status === 'REJECTED') {
    return remark || 'Admin rejected this quotation.'
  }

  return ''
}

function normalizeSupplierRequest(record, index = 0) {
  const latestQuotation =
    record?.latestQuotation && typeof record.latestQuotation === 'object' ? record.latestQuotation : null

  const quotationStatus =
    String(latestQuotation?.status || '').trim().toUpperCase() || 'NOT_SUBMITTED'
  const decisionRemark = String(latestQuotation?.adminDecision?.remark || '').trim()

  return {
    id: record?._id || record?.id || `supplier-request-${index}`,
    requestNumber: String(record?.requestNumber || '').trim() || `SRQ-${index + 1}`,
    requestType: String(record?.requestType || 'RAW_MATERIAL').trim().toUpperCase(),
    itemName: String(record?.itemName || '').trim() || 'Unnamed item',
    quantity: Number(record?.quantity || 0),
    unit: String(record?.unit || 'units').trim() || 'units',
    status: String(record?.status || 'OPEN').trim().toUpperCase(),
    requiredBy: record?.requiredBy || '',
    createdAt: record?.createdAt || '',
    notes: String(record?.notes || '').trim(),
    hasQuotation: Boolean(latestQuotation?._id || latestQuotation?.quotationNumber),
    quotationNumber: String(latestQuotation?.quotationNumber || '').trim(),
    quotationStatus,
    quotationTotal: Number(latestQuotation?.totalAmount || 0),
    decisionRemark,
    decisionAt: latestQuotation?.adminDecision?.decidedAt || '',
    decisionMessage: buildDecisionMessage(quotationStatus, decisionRemark),
  }
}

function getStatusClass(status) {
  if (status === 'OPEN') {
    return 'supplier-status-pill supplier-status-open'
  }

  if (status === 'QUOTED') {
    return 'supplier-status-pill supplier-status-quoted'
  }

  if (status === 'APPROVED') {
    return 'supplier-status-pill supplier-status-approved'
  }

  if (status === 'REJECTED') {
    return 'supplier-status-pill supplier-status-rejected'
  }

  if (status === 'CANCELLED') {
    return 'supplier-status-pill supplier-status-cancelled'
  }

  return 'supplier-status-pill supplier-status-not-submitted'
}

function getStatusLabel(status) {
  if (status === 'OPEN') {
    return 'Open'
  }

  if (status === 'QUOTED') {
    return 'Quoted'
  }

  if (status === 'APPROVED') {
    return 'Approved'
  }

  if (status === 'REJECTED') {
    return 'Rejected'
  }

  if (status === 'CANCELLED') {
    return 'Cancelled'
  }

  return 'Unknown'
}

function getQuotationStatusClass(status) {
  if (status === 'APPROVED') {
    return 'supplier-status-pill supplier-status-approved'
  }

  if (status === 'REJECTED') {
    return 'supplier-status-pill supplier-status-rejected'
  }

  if (status === 'SUBMITTED') {
    return 'supplier-status-pill supplier-status-submitted'
  }

  if (status === 'NOT_SUBMITTED') {
    return 'supplier-status-pill supplier-status-not-submitted'
  }

  return 'supplier-status-pill supplier-status-quoted'
}

function getQuotationStatusLabel(status) {
  if (status === 'APPROVED') {
    return 'Approved by Admin'
  }

  if (status === 'REJECTED') {
    return 'Rejected by Admin'
  }

  if (status === 'SUBMITTED') {
    return 'Submitted to Admin'
  }

  if (status === 'NOT_SUBMITTED') {
    return 'Not Submitted'
  }

  return 'In Review'
}

function SupplierRequestListPage({ currentUser = null, onSessionExpired, onOpenQuotationPage }) {
  const [scope, setScope] = useState('all')
  const [requests, setRequests] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const supplierName = useMemo(() => {
    return String(currentUser?.name || currentUser?.fullName || 'Supplier').trim() || 'Supplier'
  }, [currentUser])

  const requestInsights = useMemo(() => {
    const openCount = requests.filter((request) => request.status === 'OPEN').length
    const quotationReadyCount = requests.filter(
      (request) => request.status === 'OPEN' && !request.hasQuotation,
    ).length
    const approvedCount = requests.filter((request) => request.status === 'APPROVED').length
    const rejectedCount = requests.filter((request) => request.status === 'REJECTED').length

    return [
      {
        label: 'Visible Requests',
        value: String(requests.length),
        helper: 'Items in current scope',
      },
      {
        label: 'Open For Quote',
        value: String(quotationReadyCount),
        helper: `${openCount} open total`,
      },
      {
        label: 'Approved',
        value: String(approvedCount),
        helper: `${rejectedCount} rejected`,
      },
    ]
  }, [requests])

  const handleSessionFailure = useCallback(
    (error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        if (typeof onSessionExpired === 'function') {
          onSessionExpired()
        }
        return true
      }

      return false
    },
    [onSessionExpired],
  )

  const loadRequests = useCallback(async () => {
    setIsLoading(true)

    try {
      const data = await fetchSupplierRequests({ scope })
      setRequests(data.map(normalizeSupplierRequest))
      setFeedback('')
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to load supplier requests right now.')
      setRequests([])
    } finally {
      setIsLoading(false)
    }
  }, [scope, handleSessionFailure])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  const handleLogout = async () => {
    setIsLoggingOut(true)

    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        fallbackMessage: 'Unable to sign out right now.',
      })
    } catch {
      // Always clear local session state after logout attempt.
    } finally {
      setIsLoggingOut(false)

      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }
    }
  }

  const moveToQuotationDesk = (requestId) => {
    if (requestId) {
      try {
        window.localStorage.setItem(REQUEST_STORAGE_KEY, requestId)
      } catch {
        // Ignore storage write failures and continue with navigation.
      }
    }

    if (typeof onOpenQuotationPage === 'function') {
      onOpenQuotationPage()
    }
  }

  return (
    <div className="supplier-proc-page">
      <div className="supplier-proc-shell">
        <header className="supplier-proc-header">
          <div className="supplier-proc-brand">
            <p className="supplier-proc-kicker">ANAYA WAMS | Supplier Desk</p>
            <h1>{supplierName} Request Inbox</h1>
            <p className="supplier-proc-subtitle">
              Review active and historical procurement requests, then open quotation desk for pricing.
            </p>
            <nav className="supplier-proc-nav" aria-label="Supplier procurement navigation">
              <button
                type="button"
                className="supplier-proc-nav-btn supplier-proc-nav-btn-active"
              >
                Request List
              </button>
              <button
                type="button"
                className="supplier-proc-nav-btn"
                onClick={() => moveToQuotationDesk('')}
              >
                Quotation Desk
              </button>
            </nav>
          </div>

          <div className="supplier-proc-actions">
            <button
              type="button"
              className="supplier-signout-btn"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
            </button>
          </div>
        </header>

        <section className="supplier-metric-strip" aria-label="Supplier request insights">
          {requestInsights.map((metric) => (
            <article key={metric.label} className="supplier-metric-card">
              <p className="supplier-metric-label">{metric.label}</p>
              <strong className="supplier-metric-value">{metric.value}</strong>
              <p className="supplier-metric-hint">{metric.helper}</p>
            </article>
          ))}
        </section>

        <main className="supplier-proc-main-grid">
          <section className="supplier-panel">
            <div className="supplier-panel-head">
              <div className="supplier-panel-head-copy">
                <h2>Request Scope</h2>
                <p className="supplier-panel-lede">Filter by timeline and monitor progress state.</p>
              </div>
              <div className="supplier-filter-row" role="tablist" aria-label="Request scope filters">
                {REQUEST_SCOPE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="tab"
                    className={
                      scope === option.value ? 'supplier-chip supplier-chip-active' : 'supplier-chip'
                    }
                    onClick={() => setScope(option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="supplier-panel-body">
              {feedback ? <p className="supplier-feedback supplier-feedback-error">{feedback}</p> : null}
              {isLoading ? (
                <p className="supplier-feedback supplier-feedback-muted">Loading supplier requests...</p>
              ) : null}

              {!isLoading && requests.length === 0 ? (
                <div className="supplier-empty-state">
                  <p>No requests found for this scope.</p>
                </div>
              ) : null}

              {!isLoading && requests.length > 0 ? (
                <div className="supplier-request-list">
                  {requests.map((request) => {
                    const canSubmitQuotation = request.status === 'OPEN' && !request.hasQuotation

                    return (
                      <article key={request.id} className="supplier-request-card">
                        <div className="supplier-card-top">
                          <div>
                            <h4>{request.itemName}</h4>
                            <p className="supplier-card-meta">{request.requestNumber}</p>
                          </div>
                          <span className={getStatusClass(request.status)}>{getStatusLabel(request.status)}</span>
                        </div>

                        <div className="supplier-card-grid">
                          <div className="supplier-card-field">
                            <span>Required Quantity</span>
                            <strong>
                              {request.quantity} {request.unit}
                            </strong>
                          </div>
                          <div className="supplier-card-field">
                            <span>Request Type</span>
                            <strong>{request.requestType.replaceAll('_', ' ')}</strong>
                          </div>
                          <div className="supplier-card-field">
                            <span>Need By</span>
                            <strong>{formatDate(request.requiredBy)}</strong>
                          </div>
                          <div className="supplier-card-field">
                            <span>Requested On</span>
                            <strong>{formatDate(request.createdAt)}</strong>
                          </div>
                        </div>

                        <div className="supplier-card-grid">
                          <div className="supplier-card-field">
                            <span>Quotation Status</span>
                            <strong>
                              <span className={getQuotationStatusClass(request.quotationStatus)}>
                                {getQuotationStatusLabel(request.quotationStatus)}
                              </span>
                            </strong>
                          </div>
                          <div className="supplier-card-field">
                            <span>Quoted Total</span>
                            <strong>
                              {request.hasQuotation ? formatCurrency(request.quotationTotal) : 'Not submitted'}
                            </strong>
                          </div>
                        </div>

                        {request.decisionMessage ? (
                          <p className="supplier-feedback supplier-feedback-muted">
                            Admin Decision: {request.decisionMessage}
                            {request.decisionAt ? ` (${formatDate(request.decisionAt)})` : ''}
                          </p>
                        ) : null}

                        {request.notes ? (
                          <p className="supplier-feedback supplier-feedback-muted">Request Note: {request.notes}</p>
                        ) : null}

                        <div className="supplier-card-actions">
                          <button
                            type="button"
                            className={
                              canSubmitQuotation
                                ? 'supplier-secondary-btn supplier-secondary-btn-highlight'
                                : 'supplier-secondary-btn'
                            }
                            onClick={() => moveToQuotationDesk(request.id)}
                            disabled={!canSubmitQuotation}
                          >
                            {canSubmitQuotation ? 'Prepare Quotation' : 'Quotation Locked'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </section>

          <aside className="supplier-panel">
            <div className="supplier-panel-head">
              <div className="supplier-panel-head-copy">
                <h3>Supplier Snapshot</h3>
                <p className="supplier-panel-lede">Profile data used in all quotation submissions.</p>
              </div>
            </div>
            <div className="supplier-panel-body">
              <div className="supplier-summary-strip">
                <article className="supplier-summary-card">
                  <span>Supplier Code</span>
                  <strong>{String(currentUser?.supplierCode || 'N/A').trim() || 'N/A'}</strong>
                </article>
                <article className="supplier-summary-card">
                  <span>Email</span>
                  <strong>{String(currentUser?.email || 'N/A').trim() || 'N/A'}</strong>
                </article>
                <article className="supplier-summary-card">
                  <span>Phone</span>
                  <strong>{String(currentUser?.phone || 'N/A').trim() || 'N/A'}</strong>
                </article>
              </div>

              <p className="supplier-feedback supplier-feedback-muted">
                Use Quotation Desk to send pricing. Once admin approves or rejects, decision notes will appear
                directly in your request history.
              </p>
            </div>
          </aside>
        </main>
      </div>
    </div>
  )
}

export default SupplierRequestListPage
