import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, apiRequest } from '../../auth/apiClient'
import {
  fetchSupplierQuotations,
  fetchSupplierRequests,
  submitSupplierQuotation,
} from '../../procurement/procurementClient'
import './SupplierProcurementPage.css'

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

function normalizeRequest(record, index = 0) {
  return {
    id: record?._id || record?.id || `quote-request-${index}`,
    requestNumber: String(record?.requestNumber || '').trim() || `SRQ-${index + 1}`,
    itemName: String(record?.itemName || '').trim() || 'Unnamed item',
    quantity: Number(record?.quantity || 0),
    unit: String(record?.unit || 'units').trim() || 'units',
    requiredBy: record?.requiredBy || '',
    status: String(record?.status || 'OPEN').trim().toUpperCase(),
    notes: String(record?.notes || '').trim(),
    hasQuotation: Boolean(record?.latestQuotation?._id || record?.latestQuotation?.quotationNumber),
  }
}

function normalizeQuotation(record, index = 0) {
  const request = record?.request && typeof record.request === 'object' ? record.request : null
  const status = String(record?.status || 'SUBMITTED').trim().toUpperCase()
  const decisionRemark = String(record?.adminDecision?.remark || '').trim()

  return {
    id: record?._id || record?.id || `supplier-quotation-${index}`,
    quotationNumber: String(record?.quotationNumber || '').trim() || `SQT-${index + 1}`,
    status,
    requestNumber: String(request?.requestNumber || '').trim() || 'N/A',
    itemName: String(request?.itemName || '').trim() || 'N/A',
    quotedQty: Number(record?.quotedQty || 0),
    unit: String(request?.unit || 'units').trim() || 'units',
    unitPrice: Number(record?.unitPrice || 0),
    totalAmount: Number(record?.totalAmount || 0),
    createdAt: record?.createdAt || '',
    decisionRemark,
    decisionAt: record?.adminDecision?.decidedAt || '',
    decisionMessage: buildDecisionMessage(status, decisionRemark),
  }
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

  return 'supplier-status-pill supplier-status-not-submitted'
}

function getQuotationStatusLabel(status) {
  if (status === 'APPROVED') {
    return 'Approved'
  }

  if (status === 'REJECTED') {
    return 'Rejected'
  }

  if (status === 'SUBMITTED') {
    return 'Submitted'
  }

  return 'Unknown'
}

function SupplierQuotationPage({ currentUser = null, onSessionExpired, onOpenRequestsPage }) {
  const [openRequests, setOpenRequests] = useState([])
  const [quotations, setQuotations] = useState([])
  const [selectedRequestId, setSelectedRequestId] = useState('')
  const [formValues, setFormValues] = useState({
    quotedQty: '',
    unitPrice: '',
    taxAmount: '0',
    discountAmount: '0',
    shippingAmount: '0',
    deliveryLeadDays: '0',
    currency: 'INR',
    notes: '',
  })
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackTone, setFeedbackTone] = useState('muted')
  const [isLoggingOut, setIsLoggingOut] = useState(false)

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

  const selectedRequest = useMemo(
    () => openRequests.find((request) => request.id === selectedRequestId) || null,
    [openRequests, selectedRequestId],
  )

  const quotationInsights = useMemo(() => {
    const submittedCount = quotations.filter((quotation) => quotation.status === 'SUBMITTED').length
    const approvedCount = quotations.filter((quotation) => quotation.status === 'APPROVED').length
    const rejectedCount = quotations.filter((quotation) => quotation.status === 'REJECTED').length

    return [
      {
        label: 'Open Requests',
        value: String(openRequests.length),
        helper: 'Pending quotation input',
      },
      {
        label: 'Submitted Quotes',
        value: String(quotations.length),
        helper: `${submittedCount} under review`,
      },
      {
        label: 'Decisions',
        value: String(approvedCount + rejectedCount),
        helper: `${approvedCount} approved | ${rejectedCount} rejected`,
      },
    ]
  }, [openRequests, quotations])

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)

    try {
      const [requestsPayload, quotationsPayload] = await Promise.all([
        fetchSupplierRequests({ scope: 'current' }),
        fetchSupplierQuotations(),
      ])

      const availableRequests = requestsPayload
        .map(normalizeRequest)
        .filter((request) => request.status === 'OPEN' && !request.hasQuotation)

      const normalizedQuotations = quotationsPayload.map(normalizeQuotation)

      setOpenRequests(availableRequests)
      setQuotations(normalizedQuotations)

      const persistedRequestId = (() => {
        try {
          return window.localStorage.getItem(REQUEST_STORAGE_KEY) || ''
        } catch {
          return ''
        }
      })()

      setSelectedRequestId((previous) => {
        if (previous && availableRequests.some((request) => request.id === previous)) {
          return previous
        }

        if (persistedRequestId && availableRequests.some((request) => request.id === persistedRequestId)) {
          return persistedRequestId
        }

        return availableRequests[0]?.id || ''
      })

      if (!feedback || feedbackTone === 'error') {
        setFeedback('Select a request card, complete quotation values, and send to admin review.')
        setFeedbackTone('muted')
      }
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to load quotation workspace right now.')
      setFeedbackTone('error')
      setOpenRequests([])
      setQuotations([])
    } finally {
      setIsLoading(false)
    }
  }, [feedback, feedbackTone, handleSessionFailure])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    if (!selectedRequest) {
      return
    }

    setFormValues((previous) => {
      if (String(previous.quotedQty || '').trim()) {
        return previous
      }

      return {
        ...previous,
        quotedQty: String(selectedRequest.quantity || ''),
      }
    })
  }, [selectedRequest])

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

  const handleRequestSelect = (requestId) => {
    const request = openRequests.find((item) => item.id === requestId) || null

    setSelectedRequestId(requestId)
    setFormValues((previous) => ({
      ...previous,
      quotedQty: request ? String(request.quantity || '') : previous.quotedQty,
    }))

    try {
      if (requestId) {
        window.localStorage.setItem(REQUEST_STORAGE_KEY, requestId)
      } else {
        window.localStorage.removeItem(REQUEST_STORAGE_KEY)
      }
    } catch {
      // Ignore storage issues and continue.
    }
  }

  const handleInputChange = (event) => {
    const { name, value } = event.target

    setFormValues((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const submitQuotation = async (event) => {
    event.preventDefault()

    if (!selectedRequestId) {
      setFeedback('Choose a request card before submitting quotation.')
      setFeedbackTone('error')
      return
    }

    const quotedQty = Number(formValues.quotedQty || 0)
    const unitPrice = Number(formValues.unitPrice || 0)

    if (!Number.isFinite(quotedQty) || quotedQty <= 0) {
      setFeedback('Quoted quantity must be greater than zero.')
      setFeedbackTone('error')
      return
    }

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setFeedback('Unit price must be zero or greater.')
      setFeedbackTone('error')
      return
    }

    setIsSubmitting(true)

    try {
      await submitSupplierQuotation({
        requestId: selectedRequestId,
        quotedQty,
        unitPrice,
        taxAmount: Number(formValues.taxAmount || 0),
        discountAmount: Number(formValues.discountAmount || 0),
        shippingAmount: Number(formValues.shippingAmount || 0),
        deliveryLeadDays: Number(formValues.deliveryLeadDays || 0),
        currency: String(formValues.currency || 'INR').trim().toUpperCase() || 'INR',
        notes: String(formValues.notes || '').trim(),
      })

      try {
        window.localStorage.removeItem(REQUEST_STORAGE_KEY)
      } catch {
        // Ignore storage cleanup failures.
      }

      setFormValues({
        quotedQty: '',
        unitPrice: '',
        taxAmount: '0',
        discountAmount: '0',
        shippingAmount: '0',
        deliveryLeadDays: '0',
        currency: 'INR',
        notes: '',
      })

      setFeedback('Quotation sent to admin successfully. Waiting for approval or rejection.')
      setFeedbackTone('success')

      await loadDashboard()
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to submit quotation right now.')
      setFeedbackTone('error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const subtotal = Math.max(0, Number(formValues.quotedQty || 0) * Number(formValues.unitPrice || 0))
  const totalAmount = Math.max(
    0,
    subtotal +
      Number(formValues.taxAmount || 0) +
      Number(formValues.shippingAmount || 0) -
      Number(formValues.discountAmount || 0),
  )

  const feedbackClassName =
    feedbackTone === 'error'
      ? 'supplier-feedback supplier-feedback-error'
      : feedbackTone === 'success'
        ? 'supplier-feedback supplier-feedback-success'
        : 'supplier-feedback supplier-feedback-muted'

  return (
    <div className="supplier-proc-page">
      <div className="supplier-proc-shell">
        <header className="supplier-proc-header">
          <div className="supplier-proc-brand">
            <p className="supplier-proc-kicker">ANAYA WAMS | Supplier Desk</p>
            <h1>Quotation Workspace</h1>
            <p className="supplier-proc-subtitle">
              Review request cards, prepare your quotation, and send pricing directly to admin.
            </p>
            <nav className="supplier-proc-nav" aria-label="Supplier procurement navigation">
              <button
                type="button"
                className="supplier-proc-nav-btn"
                onClick={() => typeof onOpenRequestsPage === 'function' && onOpenRequestsPage()}
              >
                Request List
              </button>
              <button type="button" className="supplier-proc-nav-btn supplier-proc-nav-btn-active">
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

        <section className="supplier-metric-strip" aria-label="Quotation insights">
          {quotationInsights.map((metric) => (
            <article key={metric.label} className="supplier-metric-card">
              <p className="supplier-metric-label">{metric.label}</p>
              <strong className="supplier-metric-value">{metric.value}</strong>
              <p className="supplier-metric-hint">{metric.helper}</p>
            </article>
          ))}
        </section>

        <main className="supplier-proc-main-grid supplier-quote-main-grid">
          <section className="supplier-panel">
            <div className="supplier-panel-head">
              <div className="supplier-panel-head-copy">
                <h2>Open Request Board</h2>
                <p className="supplier-panel-lede">Choose one request card to compose and send quotation.</p>
              </div>
              <button
                type="button"
                className="supplier-ghost-btn"
                onClick={() => void loadDashboard()}
                disabled={isLoading || isSubmitting}
              >
                Refresh
              </button>
            </div>

            <div className="supplier-panel-body">
              {isLoading ? <p className="supplier-feedback supplier-feedback-muted">Loading workspace...</p> : null}

              {!isLoading && openRequests.length === 0 ? (
                <div className="supplier-empty-state">
                  <p>No open requests available for new quotations.</p>
                </div>
              ) : null}

              {!isLoading && openRequests.length > 0 ? (
                <div className="supplier-request-list supplier-quote-request-list">
                  {openRequests.map((request) => {
                    const isSelected = request.id === selectedRequestId

                    return (
                      <article
                        key={request.id}
                        className={
                          isSelected
                            ? 'supplier-request-card supplier-quote-request-card supplier-quote-request-card-selected'
                            : 'supplier-request-card supplier-quote-request-card'
                        }
                      >
                        <div className="supplier-card-top">
                          <div>
                            <h4>{request.itemName}</h4>
                            <p className="supplier-card-meta">{request.requestNumber}</p>
                          </div>
                          <span className="supplier-status-pill supplier-status-open">Open Request</span>
                        </div>

                        <div className="supplier-card-grid">
                          <div className="supplier-card-field">
                            <span>Quantity</span>
                            <strong>
                              {request.quantity} {request.unit}
                            </strong>
                          </div>
                          <div className="supplier-card-field">
                            <span>Need By</span>
                            <strong>{formatDate(request.requiredBy)}</strong>
                          </div>
                        </div>

                        {request.notes ? (
                          <p className="supplier-feedback supplier-feedback-muted">Request Note: {request.notes}</p>
                        ) : null}

                        <div className="supplier-card-actions">
                          <button
                            type="button"
                            className={isSelected ? 'supplier-primary-btn' : 'supplier-secondary-btn'}
                            onClick={() => handleRequestSelect(request.id)}
                            disabled={isSubmitting}
                          >
                            {isSelected ? 'Selected For Quotation' : 'Use This Request'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </section>

          <aside className="supplier-panel supplier-quote-composer">
            <div className="supplier-panel-head">
              <div className="supplier-panel-head-copy">
                <h3>Quotation Composer</h3>
                <p className="supplier-panel-lede">Fill commercial terms and submit directly to admin.</p>
              </div>
            </div>

            <div className="supplier-panel-body">
              <p className={feedbackClassName}>{feedback}</p>

              {selectedRequest ? (
                <article className="supplier-selected-request">
                  <p className="supplier-metric-label">Selected Request</p>
                  <h4>{selectedRequest.itemName}</h4>
                  <p className="supplier-card-meta">{selectedRequest.requestNumber}</p>
                  <div className="supplier-card-grid">
                    <div className="supplier-card-field">
                      <span>Required Qty</span>
                      <strong>
                        {selectedRequest.quantity} {selectedRequest.unit}
                      </strong>
                    </div>
                    <div className="supplier-card-field">
                      <span>Need By</span>
                      <strong>{formatDate(selectedRequest.requiredBy)}</strong>
                    </div>
                  </div>
                </article>
              ) : (
                <div className="supplier-selected-request supplier-selected-request-empty">
                  <p>Select a request card from the left panel to start quotation drafting.</p>
                </div>
              )}

              <form onSubmit={submitQuotation} className="supplier-form-grid">
                <div className="supplier-form-field">
                  <label htmlFor="quotation-qty">Quoted Quantity</label>
                  <input
                    id="quotation-qty"
                    name="quotedQty"
                    className="supplier-input"
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={formValues.quotedQty}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-unit-price">Unit Price</label>
                  <input
                    id="quotation-unit-price"
                    name="unitPrice"
                    className="supplier-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formValues.unitPrice}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-tax">Tax Amount</label>
                  <input
                    id="quotation-tax"
                    name="taxAmount"
                    className="supplier-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formValues.taxAmount}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-discount">Discount Amount</label>
                  <input
                    id="quotation-discount"
                    name="discountAmount"
                    className="supplier-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formValues.discountAmount}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-shipping">Shipping Amount</label>
                  <input
                    id="quotation-shipping"
                    name="shippingAmount"
                    className="supplier-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formValues.shippingAmount}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-lead-time">Delivery Lead Days</label>
                  <input
                    id="quotation-lead-time"
                    name="deliveryLeadDays"
                    className="supplier-input"
                    type="number"
                    min="0"
                    step="1"
                    value={formValues.deliveryLeadDays}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="supplier-form-field">
                  <label htmlFor="quotation-currency">Currency</label>
                  <input
                    id="quotation-currency"
                    name="currency"
                    className="supplier-input"
                    type="text"
                    maxLength={8}
                    value={formValues.currency}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                  />
                </div>

                <div className="supplier-form-field supplier-form-field-full">
                  <label htmlFor="quotation-notes">Notes</label>
                  <textarea
                    id="quotation-notes"
                    name="notes"
                    className="supplier-textarea"
                    value={formValues.notes}
                    onChange={handleInputChange}
                    disabled={isSubmitting}
                    placeholder="Delivery plan, payment terms, assumptions..."
                  />
                </div>

                <div className="supplier-form-field supplier-form-field-full">
                  <div className="supplier-summary-strip">
                    <article className="supplier-summary-card">
                      <span>Subtotal</span>
                      <strong>{formatCurrency(subtotal)}</strong>
                    </article>
                    <article className="supplier-summary-card">
                      <span>Grand Total</span>
                      <strong>{formatCurrency(totalAmount)}</strong>
                    </article>
                    <article className="supplier-summary-card">
                      <span>Supplier</span>
                      <strong>{String(currentUser?.supplierCode || 'N/A').trim() || 'N/A'}</strong>
                    </article>
                  </div>
                </div>

                <div className="supplier-form-actions supplier-form-field-full">
                  <button
                    type="submit"
                    className="supplier-primary-btn"
                    disabled={isSubmitting || !selectedRequestId}
                  >
                    {isSubmitting ? 'Submitting...' : 'Send Quotation To Admin'}
                  </button>
                </div>
              </form>
            </div>
          </aside>
        </main>

        <section className="supplier-panel supplier-panel-full">
          <div className="supplier-panel-head">
            <div className="supplier-panel-head-copy">
              <h3>Quotation History</h3>
              <p className="supplier-panel-lede">
                Track submitted quotations and view admin remarks with decision timeline.
              </p>
            </div>
          </div>

          <div className="supplier-panel-body">
            {isLoading && quotations.length === 0 ? (
              <p className="supplier-feedback supplier-feedback-muted">Loading quotation history...</p>
            ) : null}

            {!isLoading && quotations.length === 0 ? (
              <div className="supplier-empty-state">
                <p>No submitted quotations yet.</p>
              </div>
            ) : null}

            {quotations.length > 0 ? (
              <div className="supplier-quotation-list">
                {quotations.map((quotation) => (
                  <article key={quotation.id} className="supplier-quotation-card">
                    <div className="supplier-card-top">
                      <div>
                        <h4>{quotation.quotationNumber}</h4>
                        <p className="supplier-card-meta">
                          {quotation.requestNumber} | {quotation.itemName}
                        </p>
                      </div>
                      <span className={getQuotationStatusClass(quotation.status)}>
                        {getQuotationStatusLabel(quotation.status)}
                      </span>
                    </div>

                    <div className="supplier-card-grid">
                      <div className="supplier-card-field">
                        <span>Quoted</span>
                        <strong>
                          {quotation.quotedQty} {quotation.unit}
                        </strong>
                      </div>
                      <div className="supplier-card-field">
                        <span>Unit Price</span>
                        <strong>{formatCurrency(quotation.unitPrice)}</strong>
                      </div>
                      <div className="supplier-card-field">
                        <span>Total</span>
                        <strong>{formatCurrency(quotation.totalAmount)}</strong>
                      </div>
                      <div className="supplier-card-field">
                        <span>Submitted On</span>
                        <strong>{formatDate(quotation.createdAt)}</strong>
                      </div>
                    </div>

                    {quotation.decisionMessage ? (
                      <p className="supplier-feedback supplier-feedback-muted">
                        Admin Decision: {quotation.decisionMessage}
                        {quotation.decisionAt ? ` (${formatDate(quotation.decisionAt)})` : ''}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  )
}

export default SupplierQuotationPage
