import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../auth/apiClient'
import {
  createAdminSupplierRequest,
  decideAdminSupplierQuotation,
  fetchAdminSupplierQuotations,
  fetchAdminSupplierRequests,
  fetchRawMaterialsForProcurement,
  fetchSuppliersForProcurement,
} from '../../procurement/procurementClient'
import './AdminSupplierProcurementPage.css'

const TOP_NAV_ITEMS = ['Orders', 'Inventory', 'Procurement']
const ALL_SUPPLIERS_VALUE = '__ALL_SUPPLIERS__'

const REQUEST_SCOPE_OPTIONS = [
  { value: 'current', label: 'Current' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All' },
]

const QUOTATION_FILTER_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
]

const INITIAL_REQUEST_FORM = {
  supplierId: '',
  requestType: 'RAW_MATERIAL',
  rawMaterialId: '',
  itemName: '',
  quantity: '',
  unit: 'kg',
  requiredBy: '',
  notes: '',
}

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

function normalizeSupplier(record, index = 0) {
  return {
    id: record?._id || record?.id || `supplier-${index}`,
    name: String(record?.name || '').trim() || `Supplier ${index + 1}`,
    supplierCode: String(record?.supplierCode || '').trim() || 'N/A',
  }
}

function normalizeRawMaterial(record, index = 0) {
  return {
    id: record?._id || record?.id || `raw-material-${index}`,
    name: String(record?.name || '').trim() || `Raw Material ${index + 1}`,
    materialCode: String(record?.materialCode || '').trim() || 'N/A',
    unit: String(record?.unit || '').trim() || 'kg',
  }
}

function normalizeSupplierRequest(record, index = 0) {
  return {
    id: record?._id || record?.id || `supplier-request-${index}`,
    requestNumber: String(record?.requestNumber || '').trim() || `SRQ-${index + 1}`,
    supplierName: String(record?.supplier?.name || '').trim() || 'Unknown supplier',
    supplierCode: String(record?.supplier?.supplierCode || '').trim() || 'N/A',
    itemName: String(record?.itemName || '').trim() || 'N/A',
    quantity: Number(record?.quantity || 0),
    unit: String(record?.unit || 'units').trim() || 'units',
    status: String(record?.status || 'OPEN').trim().toUpperCase(),
    requiredBy: record?.requiredBy || '',
    createdAt: record?.createdAt || '',
    notes: String(record?.notes || '').trim(),
  }
}

function normalizeSupplierQuotation(record, index = 0) {
  const request = record?.request && typeof record.request === 'object' ? record.request : null

  return {
    id: record?._id || record?.id || `supplier-quotation-${index}`,
    quotationNumber: String(record?.quotationNumber || '').trim() || `SQT-${index + 1}`,
    status: String(record?.status || 'SUBMITTED').trim().toUpperCase(),
    supplierName:
      String(record?.supplier?.name || request?.supplier?.name || '').trim() || 'Unknown supplier',
    supplierCode:
      String(record?.supplier?.supplierCode || request?.supplier?.supplierCode || '').trim() || 'N/A',
    requestNumber: String(request?.requestNumber || '').trim() || 'N/A',
    itemName: String(request?.itemName || '').trim() || 'N/A',
    quotedQty: Number(record?.quotedQty || 0),
    unit: String(request?.unit || 'units').trim() || 'units',
    unitPrice: Number(record?.unitPrice || 0),
    totalAmount: Number(record?.totalAmount || 0),
    submittedAt: record?.createdAt || '',
    decisionRemark: String(record?.adminDecision?.remark || '').trim(),
    decisionAt: record?.adminDecision?.decidedAt || '',
  }
}

function getStatusBadgeClass(status) {
  if (status === 'OPEN') {
    return 'admin-proc-status admin-proc-status-open'
  }

  if (status === 'QUOTED') {
    return 'admin-proc-status admin-proc-status-submitted'
  }

  if (status === 'APPROVED') {
    return 'admin-proc-status admin-proc-status-approved'
  }

  if (status === 'REJECTED') {
    return 'admin-proc-status admin-proc-status-rejected'
  }

  if (status === 'SUBMITTED') {
    return 'admin-proc-status admin-proc-status-submitted'
  }

  return 'admin-proc-status admin-proc-status-neutral'
}

function getStatusLabel(status) {
  if (!status) {
    return 'Unknown'
  }

  return status.charAt(0) + status.slice(1).toLowerCase()
}

function AdminSupplierProcurementPage({
  currentUser = null,
  onSessionExpired,
  onBackToOrders,
  onOpenInventoryPage,
}) {
  const [activeTopNav, setActiveTopNav] = useState('Procurement')
  const [requestScope, setRequestScope] = useState('current')
  const [quotationFilter, setQuotationFilter] = useState('')
  const [suppliers, setSuppliers] = useState([])
  const [rawMaterials, setRawMaterials] = useState([])
  const [requests, setRequests] = useState([])
  const [quotations, setQuotations] = useState([])
  const [requestForm, setRequestForm] = useState(INITIAL_REQUEST_FORM)
  const [decisionRemarks, setDecisionRemarks] = useState({})
  const [isBootstrapping, setIsBootstrapping] = useState(false)
  const [isRequestLoading, setIsRequestLoading] = useState(false)
  const [isQuotationLoading, setIsQuotationLoading] = useState(false)
  const [isCreatingRequest, setIsCreatingRequest] = useState(false)
  const [decisionInFlightId, setDecisionInFlightId] = useState('')
  const [feedback, setFeedback] = useState('')
  const [feedbackTone, setFeedbackTone] = useState('muted')

  const adminName = useMemo(() => {
    return String(currentUser?.name || currentUser?.fullName || 'Admin').trim() || 'Admin'
  }, [currentUser])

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

  const loadRequestList = useCallback(async () => {
    setIsRequestLoading(true)

    try {
      const data = await fetchAdminSupplierRequests({ scope: requestScope })
      setRequests(data.map(normalizeSupplierRequest))
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to load supplier requests right now.')
      setFeedbackTone('error')
      setRequests([])
    } finally {
      setIsRequestLoading(false)
    }
  }, [requestScope, handleSessionFailure])

  const loadQuotationList = useCallback(async () => {
    setIsQuotationLoading(true)

    try {
      const data = await fetchAdminSupplierQuotations({ status: quotationFilter })
      setQuotations(data.map(normalizeSupplierQuotation))
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to load supplier quotations right now.')
      setFeedbackTone('error')
      setQuotations([])
    } finally {
      setIsQuotationLoading(false)
    }
  }, [quotationFilter, handleSessionFailure])

  const bootstrapPage = useCallback(async () => {
    setIsBootstrapping(true)

    try {
      const [suppliersPayload, rawMaterialsPayload] = await Promise.all([
        fetchSuppliersForProcurement(),
        fetchRawMaterialsForProcurement(),
      ])

      setSuppliers(suppliersPayload.map(normalizeSupplier))
      setRawMaterials(rawMaterialsPayload.map(normalizeRawMaterial))

      if (!feedback || feedbackTone === 'error') {
        setFeedback('Create supplier requests and action incoming quotations from this dashboard.')
        setFeedbackTone('muted')
      }
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to initialize procurement dashboard right now.')
      setFeedbackTone('error')
      setSuppliers([])
      setRawMaterials([])
    } finally {
      setIsBootstrapping(false)
    }
  }, [feedback, feedbackTone, handleSessionFailure])

  useEffect(() => {
    void bootstrapPage()
  }, [bootstrapPage])

  useEffect(() => {
    void loadRequestList()
  }, [loadRequestList])

  useEffect(() => {
    void loadQuotationList()
  }, [loadQuotationList])

  const handleTopNavClick = (item) => {
    setActiveTopNav(item)

    if (item === 'Orders') {
      if (typeof onBackToOrders === 'function') {
        onBackToOrders()
        return
      }

      setFeedback('Orders page is not connected in this build.')
      setFeedbackTone('error')
      return
    }

    if (item === 'Inventory') {
      if (typeof onOpenInventoryPage === 'function') {
        onOpenInventoryPage()
        return
      }

      setFeedback('Inventory page is not connected in this build.')
      setFeedbackTone('error')
      return
    }

    if (item === 'Procurement') {
      setFeedback('Supplier procurement dashboard is active.')
      setFeedbackTone('muted')
    }
  }

  const handleRequestFormChange = (event) => {
    const { name, value } = event.target

    if (name === 'rawMaterialId') {
      const material = rawMaterials.find((entry) => entry.id === value)

      setRequestForm((previous) => ({
        ...previous,
        rawMaterialId: value,
        itemName: material ? material.name : previous.itemName,
        unit: material ? material.unit : previous.unit,
      }))
      return
    }

    setRequestForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const createRequest = async (event) => {
    event.preventDefault()

    const sendToAll = requestForm.supplierId === ALL_SUPPLIERS_VALUE

    const payload = {
      supplierId: sendToAll ? undefined : requestForm.supplierId,
      sendToAll,
      requestType: requestForm.requestType,
      rawMaterialId: requestForm.rawMaterialId || undefined,
      itemName: requestForm.itemName,
      quantity: Number(requestForm.quantity),
      unit: requestForm.unit,
      requiredBy: requestForm.requiredBy || undefined,
      notes: requestForm.notes,
    }

    if (!payload.sendToAll && !payload.supplierId) {
      setFeedback('Please choose a supplier or use broadcast to all suppliers.')
      setFeedbackTone('error')
      return
    }

    if (!payload.itemName.trim()) {
      setFeedback('Please enter an item name for the request.')
      setFeedbackTone('error')
      return
    }

    if (!Number.isFinite(payload.quantity) || payload.quantity <= 0) {
      setFeedback('Request quantity must be greater than zero.')
      setFeedbackTone('error')
      return
    }

    setIsCreatingRequest(true)

    try {
      const response = await createAdminSupplierRequest(payload)
      setRequestForm(INITIAL_REQUEST_FORM)
      if (response.message) {
        setFeedback(response.message)
      } else if (payload.sendToAll) {
        setFeedback(`Supplier request sent to ${response.count || 0} suppliers successfully.`)
      } else {
        setFeedback('Supplier request sent successfully.')
      }
      setFeedbackTone('success')
      await loadRequestList()
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to create supplier request right now.')
      setFeedbackTone('error')
    } finally {
      setIsCreatingRequest(false)
    }
  }

  const updateQuotationDecision = async (quotationId, decision) => {
    const remark = String(decisionRemarks[quotationId] || '').trim()

    setDecisionInFlightId(quotationId)

    try {
      await decideAdminSupplierQuotation(quotationId, {
        decision,
        remark,
      })

      setDecisionRemarks((previous) => ({
        ...previous,
        [quotationId]: '',
      }))

      setFeedback(`Quotation ${decision.toLowerCase()} successfully.`)
      setFeedbackTone('success')

      await Promise.all([loadRequestList(), loadQuotationList()])
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to update quotation decision right now.')
      setFeedbackTone('error')
    } finally {
      setDecisionInFlightId('')
    }
  }

  const feedbackClassName =
    feedbackTone === 'error'
      ? 'admin-proc-feedback admin-proc-feedback-error'
      : feedbackTone === 'success'
        ? 'admin-proc-feedback admin-proc-feedback-success'
        : 'admin-proc-feedback admin-proc-feedback-muted'

  return (
    <div className="admin-proc-page">
      <header className="admin-proc-topbar">
        <div className="admin-proc-topbar-left">
          <p className="admin-proc-kicker">ANAYA WAMS | Admin Procurement</p>
          <h1>{adminName} Supplier Dashboard</h1>
          <nav className="admin-proc-nav" aria-label="Admin procurement navigation">
            {TOP_NAV_ITEMS.map((item) => (
              <button
                key={item}
                type="button"
                className={item === activeTopNav ? 'admin-proc-nav-btn active' : 'admin-proc-nav-btn'}
                onClick={() => handleTopNavClick(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="admin-proc-main">
        <p className={feedbackClassName}>{feedback}</p>

        <section className="admin-proc-layout">
          <div className="admin-proc-column">
            <article className="admin-proc-panel">
              <div className="admin-proc-panel-head">
                <h2>Send Supplier Request</h2>
                <span>{isBootstrapping ? 'Loading...' : `${suppliers.length} suppliers`}</span>
              </div>

              <form className="admin-proc-form" onSubmit={createRequest}>
                <label>
                  Supplier
                  <select
                    name="supplierId"
                    value={requestForm.supplierId}
                    onChange={handleRequestFormChange}
                    required
                    disabled={isCreatingRequest}
                  >
                    <option value="">Select supplier</option>
                    <option value={ALL_SUPPLIERS_VALUE}>All Active Suppliers | Broadcast</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name} | {supplier.supplierCode}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Request Type
                  <select
                    name="requestType"
                    value={requestForm.requestType}
                    onChange={handleRequestFormChange}
                    disabled={isCreatingRequest}
                  >
                    <option value="RAW_MATERIAL">Raw Material</option>
                    <option value="SERVICE">Service</option>
                    <option value="OTHER">Other</option>
                  </select>
                </label>

                <label>
                  Raw Material (Optional)
                  <select
                    name="rawMaterialId"
                    value={requestForm.rawMaterialId}
                    onChange={handleRequestFormChange}
                    disabled={isCreatingRequest}
                  >
                    <option value="">Not linked</option>
                    {rawMaterials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} | {material.materialCode}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Item Name
                  <input
                    name="itemName"
                    value={requestForm.itemName}
                    onChange={handleRequestFormChange}
                    placeholder="Steel coil, battery pack, logistics support..."
                    disabled={isCreatingRequest}
                    required
                  />
                </label>

                <label>
                  Quantity
                  <input
                    name="quantity"
                    type="number"
                    min="0.0001"
                    step="0.0001"
                    value={requestForm.quantity}
                    onChange={handleRequestFormChange}
                    disabled={isCreatingRequest}
                    required
                  />
                </label>

                <label>
                  Unit
                  <input
                    name="unit"
                    value={requestForm.unit}
                    onChange={handleRequestFormChange}
                    disabled={isCreatingRequest}
                    required
                  />
                </label>

                <label>
                  Required By
                  <input
                    name="requiredBy"
                    type="date"
                    value={requestForm.requiredBy}
                    onChange={handleRequestFormChange}
                    disabled={isCreatingRequest}
                  />
                </label>

                <label className="admin-proc-full-width">
                  Notes
                  <textarea
                    name="notes"
                    value={requestForm.notes}
                    onChange={handleRequestFormChange}
                    placeholder="Quality grade, packaging requirement, delivery window..."
                    disabled={isCreatingRequest}
                  />
                </label>

                <div className="admin-proc-actions">
                  <button type="submit" disabled={isCreatingRequest}>
                    {isCreatingRequest ? 'Sending...' : 'Send Request'}
                  </button>
                </div>
              </form>
            </article>

            <article className="admin-proc-panel">
              <div className="admin-proc-panel-head">
                <h2>Request List</h2>
                <div className="admin-proc-chip-row">
                  {REQUEST_SCOPE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={
                        requestScope === option.value ? 'admin-proc-chip active' : 'admin-proc-chip'
                      }
                      onClick={() => setRequestScope(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-proc-list">
                {isRequestLoading ? <p className="admin-proc-note">Loading requests...</p> : null}

                {!isRequestLoading && requests.length === 0 ? (
                  <p className="admin-proc-note">No requests found.</p>
                ) : null}

                {!isRequestLoading &&
                  requests.map((request) => (
                    <article key={request.id} className="admin-proc-list-item">
                      <div className="admin-proc-list-head">
                        <h3>{request.itemName}</h3>
                        <span className={getStatusBadgeClass(request.status)}>
                          {getStatusLabel(request.status)}
                        </span>
                      </div>
                      <p>{request.requestNumber}</p>
                      <p>
                        Supplier: {request.supplierName} ({request.supplierCode})
                      </p>
                      <p>
                        Qty: {request.quantity} {request.unit} | Need By: {formatDate(request.requiredBy)}
                      </p>
                      <p>Created: {formatDate(request.createdAt)}</p>
                      {request.notes ? <p>Note: {request.notes}</p> : null}
                    </article>
                  ))}
              </div>
            </article>
          </div>

          <div className="admin-proc-column">
            <article className="admin-proc-panel">
              <div className="admin-proc-panel-head">
                <h2>Supplier Quotations</h2>
                <div className="admin-proc-chip-row">
                  {QUOTATION_FILTER_OPTIONS.map((option) => (
                    <button
                      key={option.value || 'all'}
                      type="button"
                      className={
                        quotationFilter === option.value ? 'admin-proc-chip active' : 'admin-proc-chip'
                      }
                      onClick={() => setQuotationFilter(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-proc-list">
                {isQuotationLoading ? <p className="admin-proc-note">Loading quotations...</p> : null}

                {!isQuotationLoading && quotations.length === 0 ? (
                  <p className="admin-proc-note">No quotations found.</p>
                ) : null}

                {!isQuotationLoading &&
                  quotations.map((quotation) => {
                    const isSubmitted = quotation.status === 'SUBMITTED'
                    const isDeciding = decisionInFlightId === quotation.id

                    return (
                      <article key={quotation.id} className="admin-proc-list-item">
                        <div className="admin-proc-list-head">
                          <h3>{quotation.quotationNumber}</h3>
                          <span className={getStatusBadgeClass(quotation.status)}>
                            {getStatusLabel(quotation.status)}
                          </span>
                        </div>
                        <p>
                          Request: {quotation.requestNumber} | Item: {quotation.itemName}
                        </p>
                        <p>
                          Supplier: {quotation.supplierName} ({quotation.supplierCode})
                        </p>
                        <p>
                          Qty: {quotation.quotedQty} {quotation.unit} | Unit Price:{' '}
                          {formatCurrency(quotation.unitPrice)}
                        </p>
                        <p>Total: {formatCurrency(quotation.totalAmount)}</p>
                        <p>Submitted: {formatDate(quotation.submittedAt)}</p>

                        {quotation.decisionRemark ? (
                          <p>
                            Decision Note: {quotation.decisionRemark}
                            {quotation.decisionAt ? ` (${formatDate(quotation.decisionAt)})` : ''}
                          </p>
                        ) : null}

                        {isSubmitted ? (
                          <>
                            <label className="admin-proc-remark-field">
                              Admin Remark
                              <textarea
                                value={decisionRemarks[quotation.id] || ''}
                                onChange={(event) =>
                                  setDecisionRemarks((previous) => ({
                                    ...previous,
                                    [quotation.id]: event.target.value,
                                  }))
                                }
                                placeholder="Approval note or rejection reason"
                                disabled={isDeciding}
                              />
                            </label>

                            <div className="admin-proc-actions">
                              <button
                                type="button"
                                className="admin-proc-approve-btn"
                                onClick={() => void updateQuotationDecision(quotation.id, 'APPROVED')}
                                disabled={isDeciding}
                              >
                                {isDeciding ? 'Saving...' : 'Approve'}
                              </button>
                              <button
                                type="button"
                                className="admin-proc-reject-btn"
                                onClick={() => void updateQuotationDecision(quotation.id, 'REJECTED')}
                                disabled={isDeciding}
                              >
                                {isDeciding ? 'Saving...' : 'Reject'}
                              </button>
                            </div>
                          </>
                        ) : null}
                      </article>
                    )
                  })}
              </div>
            </article>
          </div>
        </section>
      </main>
    </div>
  )
}

export default AdminSupplierProcurementPage
