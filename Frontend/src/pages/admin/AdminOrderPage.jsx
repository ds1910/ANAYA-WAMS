import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError } from '../../auth/apiClient'
import {
  fetchOrderFeasibilityReport,
  fetchOrders,
  fetchPendingOrders,
  mapOrderStatusToLabel,
  ORDER_API_STATUSES,
  updateOrderStatus,
} from '../../orders/orderClient'
import CarDetailsCard from '../../components/admin/CarDetailsCard'
import './AdminOrderPage.css'

const TOP_NAV_ITEMS = ['Orders', 'Inventory', 'Procurement']
const FILTER_TAGS = ['Pending', 'Approved', 'Rejected', 'All']

const STATUS_BY_FILTER = {
  Pending: ORDER_API_STATUSES.PENDING,
  Approved: ORDER_API_STATUSES.APPROVED,
  Rejected: ORDER_API_STATUSES.REJECTED,
  All: '',
}

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const DATE_ONLY_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
})

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatCurrency(value) {
  return CURRENCY_FORMATTER.format(Number(value || 0))
}

function formatDate(value) {
  if (!value) {
    return 'N/A'
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return 'N/A'
  }

  return DATE_ONLY_FORMATTER.format(parsed)
}

function formatDateTime(value) {
  if (!value) {
    return 'N/A'
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return 'N/A'
  }

  return DATE_TIME_FORMATTER.format(parsed)
}

function getInitials(value, fallback = 'NA') {
  const initials = String(value || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk[0]?.toUpperCase() || '')
    .join('')

  return initials || fallback
}

function getStatusClass(status) {
  if (status === ORDER_API_STATUSES.APPROVED) {
    return 'status-approved'
  }

  if (status === ORDER_API_STATUSES.REJECTED) {
    return 'status-rejected'
  }

  return 'status-pending'
}

function getHeaderStatusText(status) {
  if (status === ORDER_API_STATUSES.APPROVED) {
    return 'Approved'
  }

  if (status === ORDER_API_STATUSES.REJECTED) {
    return 'Rejected'
  }

  return 'Pending Review'
}

function getRiskToneClass(value) {
  const normalized = String(value || '').toLowerCase()

  if (normalized.includes('high')) {
    return 'tone-danger'
  }

  if (normalized.includes('medium')) {
    return 'tone-warn'
  }

  return 'tone-success'
}

function getCapacityToneClass(value) {
  const normalized = String(value || '').toLowerCase()

  if (normalized.includes('under') || normalized.includes('review') || normalized.includes('replan')) {
    return 'tone-warn'
  }

  return 'tone-success'
}

function getMaterialToneClass(value) {
  const normalized = String(value || '').toLowerCase()

  if (normalized.includes('blocked')) {
    return 'tone-danger'
  }

  return 'tone-success'
}

function getLogisticsToneClass(value) {
  const normalized = String(value || '').toLowerCase()

  if (normalized.includes('delayed') || normalized.includes('planning')) {
    return 'tone-warn'
  }

  if (normalized.includes('hold')) {
    return 'tone-danger'
  }

  return 'tone-success'
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeAdminOrder(order, index = 0) {
  const items = Array.isArray(order?.items) ? order.items : []
  const backendStatus = String(order?.status || ORDER_API_STATUSES.PENDING)
    .trim()
    .toUpperCase()

  const submittedAtSource = order?.placedAt || order?.createdAt || null
  const parsedSubmittedAt = submittedAtSource ? Date.parse(submittedAtSource) : Number.NaN
  const submittedAtTimestamp = Number.isFinite(parsedSubmittedAt) ? parsedSubmittedAt : 0

  const total = Number(order?.totals?.grandTotal ?? 0)
  const units = items.reduce((sum, item) => sum + Number(item?.quantity || 0), 0)

  const locationParts = [order?.dealerDetails?.city, order?.dealerDetails?.state].filter(Boolean)
  const country = order?.dealerDetails?.country || 'IN'
  const region = locationParts.length > 0 ? `${locationParts.join(', ')}, ${country}` : 'India'

  const priority =
    backendStatus === ORDER_API_STATUSES.REJECTED
      ? 'Critical'
      : total >= 120000
      ? 'High'
      : total >= 60000
      ? 'Medium'
      : 'Normal'

  const riskLevel =
    backendStatus === ORDER_API_STATUSES.REJECTED
      ? 'High'
      : backendStatus === ORDER_API_STATUSES.APPROVED
      ? 'Low'
      : total >= 120000
      ? 'Medium'
      : 'Low'

  return {
    id: order?._id || order?.id || `order-${index}`,
    orderReference: order?.orderReference || `ANAYA-${String(index + 1).padStart(7, '0')}`,
    productType: String(order?.productType || 'FINISHED_CAR').trim().toUpperCase(),
    dealerName: order?.dealerDetails?.dealerName || order?.dealer?.name || 'Unknown dealer',
    dealerCode: order?.dealerDetails?.dealerCode || order?.dealer?.dealerCode || 'N/A',
    contactName: order?.dealerDetails?.contactPerson || 'Dealer Contact',
    dealerPhone: String(order?.dealerDetails?.phone || order?.dealer?.phone || '').trim(),
    dealerEmail: String(order?.dealerDetails?.email || order?.dealer?.email || '').trim(),
    dealerGstNumber: String(order?.dealerDetails?.gstNumber || '').trim(),
    dealerDeliveryAddress: String(order?.dealerDetails?.deliveryAddress || '').trim(),
    contactRole: 'Senior Procurement Head',
    contactInitials: getInitials(order?.dealerDetails?.contactPerson),
    region,
    tierLabel: total >= 120000 ? 'Platinum Member' : total >= 60000 ? 'Gold Member' : 'Silver Member',
    orderDate: formatDate(submittedAtSource),
    submittedAt: formatDateTime(submittedAtSource),
    submittedAtTimestamp,
    units,
    total,
    status: mapOrderStatusToLabel(backendStatus),
    backendStatus,
    priority,
    riskLevel,
    feasibilityStatus:
      backendStatus === ORDER_API_STATUSES.APPROVED
        ? 'Feasible'
        : backendStatus === ORDER_API_STATUSES.REJECTED
        ? 'Not Feasible'
        : 'Partial',
    capacity: backendStatus === ORDER_API_STATUSES.REJECTED ? 'Needs Replan' : '82%',
    material: backendStatus === ORDER_API_STATUSES.REJECTED ? 'Blocked' : 'Ready',
    logistics:
      backendStatus === ORDER_API_STATUSES.APPROVED
        ? 'Ready'
        : backendStatus === ORDER_API_STATUSES.REJECTED
        ? 'Hold'
        : 'Delayed',
    adminRemark: String(order?.adminAction?.adminRemark || '').trim(),
    items: items.map((item, itemIndex) => ({
      model: item?.productName || 'Unknown product',
      spec: `${item?.brand || 'Brand N/A'} | ${item?.segment || 'Segment N/A'}`,
      sku: item?.sku || `SKU-${itemIndex + 1}`,
      qty: Number(item?.quantity || 0),
      allocatedDate: formatDate(item?.expectedDate),
      unitPrice: Number(item?.unitPrice || 0),
      subtotal: Number(item?.lineTotal || 0),
    })),
    totals: {
      subtotal: Number(order?.totals?.subtotal ?? 0),
      tax: Number(order?.totals?.tax ?? 0),
      handling: Number(order?.totals?.deliveryHandling ?? 0),
      grandTotal: Number(order?.totals?.grandTotal ?? 0),
    },
  }
}

function getPrimaryReportSource(payload) {
  if (!payload || typeof payload !== 'object') {
    return null
  }

  if (Array.isArray(payload.data)) {
    return payload.data[0] || null
  }

  if (payload.data && typeof payload.data === 'object') {
    return payload.data
  }

  return payload
}

function normalizeLowStockItems(items) {
  if (!Array.isArray(items)) {
    return []
  }

  return items
    .map((item, index) => {
      const requiredQty = toNumber(item?.requiredQty ?? item?.required ?? item?.qty)
      const availableQty = toNumber(item?.availableQty ?? item?.available ?? item?.inStock)

      return {
        id: String(item?.id || item?.itemId || `row-${index}`),
        itemType: String(item?.itemType || 'PRODUCT').toUpperCase(),
        itemCode: item?.itemCode || item?.materialCode || item?.sku || `ITEM-${index + 1}`,
        itemName: item?.itemName || item?.materialName || item?.name || 'Unknown item',
        requiredQty,
        availableQty,
        unit: item?.unit || 'units',
        status: item?.status || (availableQty < requiredQty ? 'Shortage' : 'Covered'),
      }
    })
    .filter((item) => item.requiredQty > 0 || item.availableQty > 0)
}

function buildFallbackLowStockItems(order) {
  if (!order || !Array.isArray(order.items)) {
    return []
  }

  return order.items
    .filter((item) => Number(item.qty || 0) >= 3)
    .map((item, index) => {
      const requiredQty = Number(item.qty || 0) + 1
      const availableQty = Math.max(Number(item.qty || 0) - 1, 0)

      return {
        id: `${order.id}-${item.sku || index}`,
        itemType: 'PRODUCT',
        itemCode: item.sku || `SKU-${index + 1}`,
        itemName: item.model || 'Unknown model',
        requiredQty,
        availableQty,
        unit: 'units',
        status: availableQty < requiredQty ? 'Shortage' : 'Covered',
      }
    })
}

function buildFallbackFeasibilityReport(order, allOrders) {
  const pendingOrderCount = allOrders.filter(
    (item) => item.backendStatus === ORDER_API_STATUSES.PENDING,
  ).length
  const approvedOrderCount = allOrders.filter(
    (item) => item.backendStatus === ORDER_API_STATUSES.APPROVED,
  ).length
  const rejectedOrderCount = allOrders.filter(
    (item) => item.backendStatus === ORDER_API_STATUSES.REJECTED,
  ).length

  const totalPendingValue = allOrders
    .filter((item) => item.backendStatus === ORDER_API_STATUSES.PENDING)
    .reduce((sum, item) => sum + Number(item.total || 0), 0)

  const lowStockItems = buildFallbackLowStockItems(order)

  let recommendation =
    'No critical stock conflicts detected. Approval can proceed after routine review.'

  if (order?.backendStatus === ORDER_API_STATUSES.REJECTED) {
    recommendation =
      'This order is currently rejected. Re-open only after dealer revises quantities and updates justification remarks.'
  } else if (lowStockItems.length > 0) {
    recommendation =
      'Review low-stock items before approval. Consider partial allocation or ask dealer to update ETA-sensitive SKUs.'
  }

  return {
    generatedFor: 'ADMIN',
    generatedAt: formatDateTime(new Date().toISOString()),
    orderReference: order?.orderReference || 'N/A',
    dealerName: order?.dealerName || 'Unknown dealer',
    dealerCode: order?.dealerCode || 'N/A',
    feasibilityStatus: lowStockItems.length > 0 ? 'Partially Feasible' : 'Feasible',
    manufacturingPlan: {
      shortageUnits: lowStockItems.reduce(
        (sum, item) => sum + Math.max(toNumber(item.requiredQty) - toNumber(item.availableQty), 0),
        0,
      ),
      evShortageUnits: 0,
      rawMaterialShortageCount: 0,
      canManufactureFromRawMaterials: true,
    },
    inventorySnapshot: {
      productItemCount: Number(order?.items?.length || 0),
      rawMaterialItemCount: Number(order?.items?.length || 0) * 2,
      lowStockItems,
    },
    salesSummary: {
      pendingOrderCount,
      approvedOrderCount,
      rejectedOrderCount,
      totalPendingValue,
      lastUpdatedAt: formatDateTime(new Date().toISOString()),
    },
    recommendation,
  }
}

function normalizeFeasibilityReport(payload, order, allOrders) {
  const source = getPrimaryReportSource(payload)
  const fallback = buildFallbackFeasibilityReport(order, allOrders)

  if (!source) {
    return fallback
  }

  const sourceInventory = source.inventorySnapshot || {}
  const sourceSales = source.salesSummary || {}
  const sourceManufacturingPlan = source.manufacturingPlan || {}

  const sourceInventoryItems =
    sourceInventory.feasibilityItems || sourceInventory.stockAndMaterialItems || sourceInventory.lowStockItems

  const lowStockItems = normalizeLowStockItems(sourceInventoryItems)

  return {
    ...fallback,
    generatedFor: source.generatedFor || fallback.generatedFor,
    generatedAt: formatDateTime(source.createdAt || source.generatedAt) || fallback.generatedAt,
    orderReference: source.orderReference || source.orderId || fallback.orderReference,
    dealerName: source.dealerName || fallback.dealerName,
    dealerCode: source.dealerCode || fallback.dealerCode,
    feasibilityStatus: source.feasibilityStatus || fallback.feasibilityStatus,
    manufacturingPlan: {
      shortageUnits: toNumber(sourceManufacturingPlan.shortageUnits, fallback.manufacturingPlan.shortageUnits),
      evShortageUnits: toNumber(
        sourceManufacturingPlan.evShortageUnits,
        fallback.manufacturingPlan.evShortageUnits,
      ),
      rawMaterialShortageCount: toNumber(
        sourceManufacturingPlan.rawMaterialShortageCount,
        fallback.manufacturingPlan.rawMaterialShortageCount,
      ),
      canManufactureFromRawMaterials:
        typeof sourceManufacturingPlan.canManufactureFromRawMaterials === 'boolean'
          ? sourceManufacturingPlan.canManufactureFromRawMaterials
          : fallback.manufacturingPlan.canManufactureFromRawMaterials,
    },
    inventorySnapshot: {
      productItemCount: toNumber(
        sourceInventory.productItemCount ?? sourceInventory.productsCount,
        fallback.inventorySnapshot.productItemCount,
      ),
      rawMaterialItemCount: toNumber(
        sourceInventory.rawMaterialItemCount ?? sourceInventory.materialsCount,
        fallback.inventorySnapshot.rawMaterialItemCount,
      ),
      lowStockItems: lowStockItems.length > 0 ? lowStockItems : fallback.inventorySnapshot.lowStockItems,
    },
    salesSummary: {
      pendingOrderCount: toNumber(
        sourceSales.pendingOrderCount ?? sourceSales.pendingCount,
        fallback.salesSummary.pendingOrderCount,
      ),
      approvedOrderCount: toNumber(
        sourceSales.approvedOrderCount ?? sourceSales.approvedCount,
        fallback.salesSummary.approvedOrderCount,
      ),
      rejectedOrderCount: toNumber(
        sourceSales.rejectedOrderCount ?? sourceSales.rejectedCount,
        fallback.salesSummary.rejectedOrderCount,
      ),
      totalPendingValue: toNumber(
        sourceSales.totalPendingValue ?? sourceSales.pendingOrderValue,
        fallback.salesSummary.totalPendingValue,
      ),
      lastUpdatedAt:
        formatDateTime(sourceSales.lastUpdatedAt || source.updatedAt || source.createdAt) ||
        fallback.salesSummary.lastUpdatedAt,
    },
    recommendation:
      source.recommendation ||
      source.summary ||
      source.decisionSuggestion ||
      fallback.recommendation,
  }
}

function AdminOrderPage({
  currentUser = null,
  onSessionExpired,
  onOpenInventoryPage,
  onOpenProcurementPage,
}) {
  const [activeTopNav, setActiveTopNav] = useState('Orders')
  const [orders, setOrders] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('Pending')
  const [activeOrderId, setActiveOrderId] = useState('')
  const [decision, setDecision] = useState('')
  const [remark, setRemark] = useState('')
  const [feedback, setFeedback] = useState('')
  const [isLoadingOrders, setIsLoadingOrders] = useState(true)
  const [isSubmittingDecision, setIsSubmittingDecision] = useState(false)
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false)
  const [isInvoiceSending, setIsInvoiceSending] = useState(false)
  const [invoiceModalMode, setInvoiceModalMode] = useState('preview')
  const [isFeasibilityModalOpen, setIsFeasibilityModalOpen] = useState(false)
  const [isFeasibilityLoading, setIsFeasibilityLoading] = useState(false)
  const [feasibilityNotice, setFeasibilityNotice] = useState('')
  const [feasibilityReport, setFeasibilityReport] = useState(null)

  const handleSessionFailure = useCallback((error) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }

      return true
    }

    return false
  }, [onSessionExpired])

  const loadOrders = useCallback(async (filter = activeFilter) => {
    setIsLoadingOrders(true)

    try {
      const normalizedFilter = STATUS_BY_FILTER[filter] || ''
      const backendOrders =
        normalizedFilter === ORDER_API_STATUSES.PENDING
          ? await fetchPendingOrders()
          : await fetchOrders(normalizedFilter)

      const normalizedOrders = backendOrders
        .map((order, index) => normalizeAdminOrder(order, index))
        .sort((left, right) => right.submittedAtTimestamp - left.submittedAtTimestamp)

      setOrders(normalizedOrders)
      setActiveOrderId((previousId) => {
        if (normalizedOrders.some((order) => order.id === previousId)) {
          return previousId
        }

        return normalizedOrders[0]?.id || ''
      })

      if (normalizedOrders.length === 0) {
        setFeedback('No orders available for this filter.')
      }
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setOrders([])
      setActiveOrderId('')
      setFeedback(error.message || 'Unable to load orders right now.')
    } finally {
      setIsLoadingOrders(false)
    }
  }, [activeFilter, handleSessionFailure])

  useEffect(() => {
    void loadOrders(activeFilter)
  }, [activeFilter, loadOrders])

  useEffect(() => {
    setDecision('')
    setRemark('')
    setIsInvoiceModalOpen(false)
    setIsInvoiceSending(false)
    setInvoiceModalMode('preview')
  }, [activeOrderId])

  const visibleOrders = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    const expectedStatus = STATUS_BY_FILTER[activeFilter] || ''

    return orders.filter((order) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        order.orderReference.toLowerCase().includes(normalizedSearch) ||
        order.dealerName.toLowerCase().includes(normalizedSearch)

      const matchesFilter =
        expectedStatus.length === 0 ? true : order.backendStatus === expectedStatus

      return matchesSearch && matchesFilter
    })
  }, [activeFilter, orders, searchTerm])

  const activeOrder =
    visibleOrders.find((order) => order.id === activeOrderId) ?? visibleOrders[0] ?? null

  const pendingCount = useMemo(
    () => orders.filter((order) => order.backendStatus === ORDER_API_STATUSES.PENDING).length,
    [orders],
  )

  const intelligenceTiles = activeOrder
    ? [
        {
          key: 'status',
          label: 'Status',
          value: activeOrder.feasibilityStatus,
          icon: 'analytics',
          tone:
            activeOrder.backendStatus === ORDER_API_STATUSES.APPROVED
              ? 'tone-success'
              : activeOrder.backendStatus === ORDER_API_STATUSES.REJECTED
              ? 'tone-danger'
              : 'tone-warn',
        },
        {
          key: 'risk',
          label: 'Risk',
          value: activeOrder.riskLevel,
          icon: 'warning',
          tone: getRiskToneClass(activeOrder.riskLevel),
        },
        {
          key: 'capacity',
          label: 'Capacity',
          value: activeOrder.capacity,
          icon: 'precision_manufacturing',
          tone: getCapacityToneClass(activeOrder.capacity),
        },
        {
          key: 'material',
          label: 'Material',
          value: activeOrder.material,
          icon: 'check_circle',
          tone: getMaterialToneClass(activeOrder.material),
        },
        {
          key: 'logistics',
          label: 'Logistics',
          value: activeOrder.logistics,
          icon: 'local_shipping',
          tone: getLogisticsToneClass(activeOrder.logistics),
        },
      ]
    : []

  const canTakeDecision = activeOrder?.backendStatus === ORDER_API_STATUSES.PENDING
  const hasNoPendingApprovals =
    !isLoadingOrders && pendingCount === 0 && activeFilter === 'Pending' && searchTerm.trim().length === 0

  const submitDecision = async () => {
    if (!activeOrder) {
      setFeedback('Please select an order before submitting a decision.')
      return
    }

    if (!canTakeDecision) {
      setFeedback('Only pending orders can be updated.')
      return
    }

    if (!decision) {
      setFeedback('Please select a decision before submitting.')
      return
    }

    if (decision === 'HOLD') {
      setFeedback('Hold action is not available right now. Use request-info workflow for follow-up.')
      return
    }

    if (decision === ORDER_API_STATUSES.REJECTED && !remark.trim()) {
      setFeedback('Please add a rejection remark before rejecting this order.')
      return
    }

    if (decision === ORDER_API_STATUSES.APPROVED) {
      setInvoiceModalMode('approval')
      setIsInvoiceModalOpen(true)
      return
    }

    setIsSubmittingDecision(true)

    try {
      const result = await updateOrderStatus(activeOrder.id, decision, remark.trim())
      const updated = result?.data

      if (!updated) {
        throw new Error('Order update completed but order details were not returned.')
      }

      const normalized = normalizeAdminOrder(updated)

      setOrders((previous) =>
        previous.map((order) => (order.id === activeOrder.id ? normalized : order)),
      )

      const backendMessage = String(result?.message || '').trim()

      if (decision === ORDER_API_STATUSES.REJECTED) {
        setFeedback(backendMessage || `Order ${normalized.orderReference} rejected successfully.`)
      } else if (decision === ORDER_API_STATUSES.APPROVED) {
        const syncedUnits = Number(result?.stockSync?.totalUnitsDeducted || 0)
        const syncMessage = syncedUnits > 0 ? ` Product stock synced for ${syncedUnits} unit(s).` : ''

        setFeedback(backendMessage || `Order ${normalized.orderReference} approved successfully.${syncMessage}`)
      } else {
        setFeedback(backendMessage || `Order ${normalized.orderReference} updated to ${normalized.status}.`)
      }

      setDecision('')
      setRemark('')
      await loadOrders(activeFilter)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      const fallbackErrorMessage =
        decision === ORDER_API_STATUSES.REJECTED
          ? 'Unable to reject order. Please verify status and remark, then retry.'
          : 'Unable to update order status.'

      setFeedback(error.message || fallbackErrorMessage)
    } finally {
      setIsSubmittingDecision(false)
    }
  }

  const confirmInvoiceAndApprove = async () => {
    if (!activeOrder) {
      setIsInvoiceModalOpen(false)
      return
    }

    setIsInvoiceSending(true)

    try {
      const result = await updateOrderStatus(activeOrder.id, ORDER_API_STATUSES.APPROVED, remark.trim())
      const updated = result?.data

      if (!updated) {
        throw new Error('Approval completed but order details were not returned.')
      }

      const normalized = normalizeAdminOrder(updated)

      setOrders((previous) =>
        previous.map((order) => (order.id === activeOrder.id ? normalized : order)),
      )

      const backendMessage = String(result?.message || '').trim()
      const invoiceNumber = String(result?.invoice?.invoiceNumber || '').trim()
      const fallbackMessage = invoiceNumber
        ? `Order ${normalized.orderReference} approved. Invoice ${invoiceNumber} sent to dealer.`
        : `Order ${normalized.orderReference} approved and invoice sent to dealer.`

      setFeedback(backendMessage || fallbackMessage)

      setIsInvoiceModalOpen(false)
      setInvoiceModalMode('preview')
      setDecision('')
      setRemark('')
      await loadOrders(activeFilter)
    } catch (error) {
      if (handleSessionFailure(error)) {
        setIsInvoiceModalOpen(false)
        setInvoiceModalMode('preview')
        return
      }

      setFeedback(error.message || 'Unable to approve order and send invoice right now.')
    } finally {
      setIsInvoiceSending(false)
    }
  }

  const openInvoicePreview = () => {
    if (!activeOrder) {
      setFeedback('Please select an order to view invoice preview.')
      return
    }

    setInvoiceModalMode('preview')
    setIsInvoiceSending(false)
    setIsInvoiceModalOpen(true)
  }

  const openFeasibilityReport = async () => {
    if (!activeOrder) {
      setFeedback('Please select an order to generate feasibility report.')
      return
    }

    setIsFeasibilityModalOpen(true)
    setIsFeasibilityLoading(true)
    setFeasibilityNotice('Preparing feasibility report for decision review...')

    try {
      const reportPayload = await fetchOrderFeasibilityReport(activeOrder.id)

      setFeasibilityReport(normalizeFeasibilityReport(reportPayload, activeOrder, orders))
      setFeasibilityNotice('Report ready. Review feasibility status, shortages, and recommendation.')
    } catch (error) {
      if (handleSessionFailure(error)) {
        setIsFeasibilityModalOpen(false)
        setIsFeasibilityLoading(false)
        return
      }

      setFeasibilityReport(buildFallbackFeasibilityReport(activeOrder, orders))
      setFeasibilityNotice(
        'Latest report could not be refreshed right now. Showing a decision-ready summary from current order data.',
      )
    } finally {
      setIsFeasibilityLoading(false)
    }
  }

  const handleTopNavClick = (item) => {
    if (item === 'Orders') {
      setActiveTopNav('Orders')
      return
    }

    if (item === 'Inventory') {
      setActiveTopNav('Inventory')

      if (typeof onOpenInventoryPage === 'function') {
        onOpenInventoryPage()
        return
      }

      setFeedback('Inventory page is not connected in this build.')
      return
    }

    if (item === 'Procurement') {
      setActiveTopNav('Procurement')

      if (typeof onOpenProcurementPage === 'function') {
        onOpenProcurementPage()
        return
      }

      setFeedback('Supplier procurement page is not connected in this build.')
      return
    }

    setFeedback(`${item} module is not available on this page.`)
  }

  const reportLowStockItems = Array.isArray(feasibilityReport?.inventorySnapshot?.lowStockItems)
    ? feasibilityReport.inventorySnapshot.lowStockItems
    : []
  const reportRequiredUnits = reportLowStockItems.reduce(
    (sum, item) => sum + toNumber(item.requiredQty),
    0,
  )
  const reportAvailableUnits = reportLowStockItems.reduce(
    (sum, item) => sum + toNumber(item.availableQty),
    0,
  )
  const reportCoveragePercent =
    reportRequiredUnits > 0
      ? Math.max(0, Math.min(100, Math.round((reportAvailableUnits / reportRequiredUnits) * 100)))
      : 100
  const reportShortageUnits = toNumber(feasibilityReport?.manufacturingPlan?.shortageUnits)
  const reportHasShortage = reportLowStockItems.length > 0 || reportShortageUnits > 0
  const reportReadinessText =
    reportCoveragePercent >= 95
      ? 'High Readiness'
      : reportCoveragePercent >= 75
      ? 'Moderate Readiness'
      : 'Low Readiness'

  return (
    <div className="admin-order-page">
      <header className="admin-order-topbar">
        <div className="topbar-brand-block">
          <h1 className="topbar-brand-title">ANAYA WAMS</h1>
          <nav className="topbar-nav" aria-label="Admin top navigation">
            {TOP_NAV_ITEMS.map((item) => (
              <button
                key={item}
                type="button"
                className={item === activeTopNav ? 'topbar-nav-btn topbar-nav-btn-active' : 'topbar-nav-btn'}
                onClick={() => handleTopNavClick(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="admin-order-layout">
        <aside className="admin-order-inbox">
          <div className="inbox-head">
            <div className="inbox-title-row">
              <h2>Order Desk</h2>
              <span className="inbox-counter">
                {activeFilter === 'Pending'
                  ? `${visibleOrders.length} New Orders`
                  : `${visibleOrders.length} Orders`}
              </span>
            </div>

            <label className="inbox-search" htmlFor="admin-order-search">
              <span className="material-symbols-outlined">search</span>
              <input
                id="admin-order-search"
                type="text"
                placeholder="Search orders..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </label>

            <div className="inbox-filter-row" role="list" aria-label="Order filters">
              {FILTER_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  role="listitem"
                  className={activeFilter === tag ? 'inbox-filter-btn inbox-filter-btn-active' : 'inbox-filter-btn'}
                  onClick={() => setActiveFilter(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="inbox-list">
            {isLoadingOrders ? <div className="empty-orders">Loading orders...</div> : null}

            {!isLoadingOrders &&
              visibleOrders.map((order) => {
                const isActive = activeOrder && activeOrder.id === order.id
                const isUrgent =
                  order.backendStatus === ORDER_API_STATUSES.PENDING &&
                  (order.priority === 'High' || order.priority === 'Critical')

                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => setActiveOrderId(order.id)}
                    className={isActive ? 'order-list-card order-list-card-active' : 'order-list-card'}
                  >
                    <div className="order-list-card-head">
                      <span className="order-ref">{order.orderReference}</span>
                      {isUrgent ? <span className="order-urgent-pill">Urgent</span> : null}
                    </div>

                    <h3>{order.dealerName}</h3>

                    <div className="order-list-meta">
                      <p>
                        <span className="material-symbols-outlined">calendar_today</span>
                        {order.orderDate}
                      </p>
                      <p>
                        <span className="material-symbols-outlined">inventory_2</span>
                        {`${order.units} Items`}
                      </p>
                    </div>

                    <div className="order-list-card-foot">
                      <span className={`order-status-chip ${getStatusClass(order.backendStatus)}`}>
                        {order.status}
                      </span>
                      <strong>{formatCurrency(order.total)}</strong>
                    </div>
                  </button>
                )
              })}

            {!isLoadingOrders && visibleOrders.length === 0 ? (
              <div className={hasNoPendingApprovals ? 'empty-orders empty-orders-complete' : 'empty-orders'}>
                {hasNoPendingApprovals
                  ? 'All pending orders are cleared. No approvals are waiting right now.'
                  : 'No orders match the selected filter or search.'}
              </div>
            ) : null}
          </div>

          <div className="inbox-foot-note">
            <p>Pending Review Queue</p>
            <strong>{pendingCount}</strong>
          </div>
        </aside>

        <section className="admin-order-workspace">
          {!activeOrder ? (
            <div className={hasNoPendingApprovals ? 'workspace-empty workspace-empty-success' : 'workspace-empty'}>
              {hasNoPendingApprovals ? (
                <div className="workspace-empty-content">
                  <span className="material-symbols-outlined">task_alt</span>
                  <h3>All approvals are completed</h3>
                  <p>
                    No orders are left to approve right now. Use Approved or Rejected filters to review
                    completed decisions.
                  </p>
                </div>
              ) : (
                'Select an order to review its manifest and submit a decision.'
              )}
            </div>
          ) : (
            <>
              <div className="workspace-header-sticky">
                <div className="workspace-heading">
                  <div className="workspace-heading-row">
                    <h1>{activeOrder.orderReference}</h1>
                    <span className={`workspace-status-pill ${getStatusClass(activeOrder.backendStatus)}`}>
                      {getHeaderStatusText(activeOrder.backendStatus)}
                    </span>
                  </div>
                  <p>{`Submitted on ${activeOrder.submittedAt} | Priority: ${activeOrder.priority}`}</p>
                </div>

                <div className="workspace-action-group">
                  <button
                    type="button"
                    className="workspace-outline-btn"
                    onClick={openInvoicePreview}
                  >
                    <span className="material-symbols-outlined">receipt_long</span>
                    View Invoice
                  </button>

                  <button
                    type="button"
                    className="workspace-primary-btn"
                    onClick={() => void openFeasibilityReport()}
                    disabled={isFeasibilityLoading}
                  >
                    <span className="material-symbols-outlined">assignment_turned_in</span>
                    {isFeasibilityLoading ? 'Preparing Report...' : 'View Feasibility Report'}
                  </button>
                </div>
              </div>

              <div className="workspace-content">
                <div className="workspace-insight-grid">
                  <article className="dealer-identity-card">
                    <h3>Dealer Identity</h3>

                    <div className="dealer-contact-line">
                      <div className="dealer-avatar">{activeOrder.contactInitials}</div>
                      <div>
                        <h4>{activeOrder.dealerName}</h4>
                        <p>{`Code: ${activeOrder.dealerCode}`}</p>
                        <div className="dealer-contact-meta">
                          <strong>{activeOrder.contactName}</strong>
                          <span>{activeOrder.contactRole}</span>
                        </div>
                      </div>
                    </div>

                    <div className="dealer-meta-grid">
                      <div>
                        <p>Region</p>
                        <strong>{activeOrder.region}</strong>
                      </div>
                      <div>
                        <p>Tier Status</p>
                        <strong>{activeOrder.tierLabel}</strong>
                      </div>
                    </div>
                  </article>

                  <article className="feasibility-intel-card">
                    <h3>Feasibility Intelligence</h3>

                    <div className="intel-grid">
                      {intelligenceTiles.map((tile) => (
                        <div key={tile.key} className={`intel-tile ${tile.tone}`}>
                          <span className="material-symbols-outlined">{tile.icon}</span>
                          <div>
                            <p>{tile.label}</p>
                            <strong>{tile.value}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                </div>

                <article className="order-manifest-card">
                  <div className="manifest-head">
                    <h3>Order Manifest</h3>
                    <span>{`${activeOrder.items.length} Entries`}</span>
                  </div>

                  <div className="manifest-table-wrap">
                    <table className="manifest-table">
                      <thead>
                        <tr>
                          <th>Car Details</th>
                          <th>Qty</th>
                          <th>Allocated Date</th>
                          <th className="text-right">Unit Price</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeOrder.items.map((item) => (
                          <tr key={`${activeOrder.id}-${item.sku}`}>
                            <td>
                              <div className="car-details-cell">
                                <CarDetailsCard
                                  model={item.model}
                                  spec={item.spec}
                                  sku={item.sku}
                                  quantity={item.qty}
                                  allocatedDate={item.allocatedDate}
                                />
                              </div>
                            </td>
                            <td>{String(item.qty).padStart(2, '0')}</td>
                            <td>{item.allocatedDate}</td>
                            <td className="text-right">{formatCurrency(item.unitPrice)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>

                <div className="financial-wrap">
                  <article className="financial-summary-card">
                    <h3>Financial Summary</h3>

                    <div className="summary-list">
                      <div className="summary-row">
                        <span>Subtotal</span>
                        <strong>{formatCurrency(activeOrder.totals.subtotal)}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Tax</span>
                        <strong>{formatCurrency(activeOrder.totals.tax)}</strong>
                      </div>
                      <div className="summary-row">
                        <span>Delivery &amp; Handling</span>
                        <strong>{formatCurrency(activeOrder.totals.handling)}</strong>
                      </div>
                      <div className="summary-divider" />
                      <div className="summary-grand">
                        <span>Grand Total</span>
                        <strong>{formatCurrency(activeOrder.totals.grandTotal)}</strong>
                      </div>
                    </div>

                    <div className="summary-note">
                      <span className="material-symbols-outlined">info</span>
                      <p>Pricing includes any active dealer incentives configured at checkout.</p>
                    </div>
                  </article>
                </div>

                {activeOrder.adminRemark ? (
                  <div className="latest-remark">{`Latest admin remark: ${activeOrder.adminRemark}`}</div>
                ) : null}

                {feedback ? <div className="feedback-banner">{feedback}</div> : null}
              </div>

              {canTakeDecision ? (
                <div className="decision-engine-bar">
                  <div className="decision-engine-inner">
                    <div className="decision-choice-group">
                      <label
                        className={
                          decision === ORDER_API_STATUSES.APPROVED
                            ? 'decision-choice decision-choice-selected'
                            : 'decision-choice'
                        }
                      >
                        <input
                          type="radio"
                          name="admin-decision"
                          value={ORDER_API_STATUSES.APPROVED}
                          checked={decision === ORDER_API_STATUSES.APPROVED}
                          onChange={() => setDecision(ORDER_API_STATUSES.APPROVED)}
                        />
                        <span>Approve</span>
                      </label>

                      <label
                        className={
                          decision === ORDER_API_STATUSES.REJECTED
                            ? 'decision-choice decision-choice-selected decision-choice-danger'
                            : 'decision-choice decision-choice-danger'
                        }
                      >
                        <input
                          type="radio"
                          name="admin-decision"
                          value={ORDER_API_STATUSES.REJECTED}
                          checked={decision === ORDER_API_STATUSES.REJECTED}
                          onChange={() => setDecision(ORDER_API_STATUSES.REJECTED)}
                        />
                        <span>Reject</span>
                      </label>

                      <label
                        className={
                          decision === 'HOLD'
                            ? 'decision-choice decision-choice-selected decision-choice-secondary'
                            : 'decision-choice decision-choice-secondary'
                        }
                      >
                        <input
                          type="radio"
                          name="admin-decision"
                          value="HOLD"
                          checked={decision === 'HOLD'}
                          onChange={() => setDecision('HOLD')}
                        />
                        <span>Hold</span>
                      </label>
                    </div>

                    <div className="decision-remark-wrap">
                      <textarea
                        rows={1}
                        value={remark}
                        onChange={(event) => setRemark(event.target.value)}
                        placeholder="Add decision remarks here..."
                      />
                    </div>

                    <button
                      type="button"
                      className="decision-submit-btn"
                      onClick={() => void submitDecision()}
                      disabled={isSubmittingDecision || !decision}
                    >
                      {isSubmittingDecision ? 'Submitting...' : 'Submit Decision'}
                    </button>
                  </div>

                  <p className="decision-note">
                    Approval opens invoice review before final send. Rejection requires a remark.
                  </p>
                </div>
              ) : null}
            </>
          )}
        </section>
      </main>

      {isInvoiceModalOpen && activeOrder ? (
        <div
          className="report-modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isInvoiceSending) {
              setIsInvoiceModalOpen(false)
            }
          }}
        >
          <section
            className="report-modal invoice-modal"
            role="dialog"
            aria-modal="true"
            aria-label={invoiceModalMode === 'approval' ? 'Invoice approval' : 'Invoice preview'}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="report-modal-head">
              <div>
                <h2>{invoiceModalMode === 'approval' ? 'Invoice Approval' : 'Invoice Preview'}</h2>
                <p>
                  {invoiceModalMode === 'approval'
                    ? 'Review invoice details before approving and sending to dealer'
                    : 'Preview invoice details in a custom card before sharing with dealer'}
                </p>
              </div>
              <button
                type="button"
                className="report-close-btn"
                aria-label={invoiceModalMode === 'approval' ? 'Close invoice approval' : 'Close invoice preview'}
                onClick={() => setIsInvoiceModalOpen(false)}
                disabled={isInvoiceSending}
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <article className="invoice-preview-card">
              <div className="invoice-preview-top">
                <div>
                  <p>Invoice Number</p>
                  <strong>{`INV-${activeOrder.orderReference}`}</strong>
                </div>
                <span className={`invoice-preview-status ${getStatusClass(activeOrder.backendStatus)}`}>
                  {activeOrder.status}
                </span>
              </div>

              <div className="invoice-preview-grid">
                <div>
                  <p>Order Reference</p>
                  <strong>{activeOrder.orderReference}</strong>
                </div>
                <div>
                  <p>Invoice Date</p>
                  <strong>{formatDateTime(new Date().toISOString())}</strong>
                </div>
                <div>
                  <p>Generated For</p>
                  <strong>{activeOrder.dealerName}</strong>
                </div>
                <div>
                  <p>Product Lines</p>
                  <strong>{`${activeOrder.items.length} Item(s)`}</strong>
                </div>
              </div>
            </article>

            <div className="invoice-meta-grid">
              <div>
                <p>Dealer</p>
                <strong>{activeOrder.dealerName}</strong>
              </div>
              <div>
                <p>Dealer Code</p>
                <strong>{activeOrder.dealerCode}</strong>
              </div>
              <div>
                <p>Contact</p>
                <strong>{activeOrder.contactName}</strong>
              </div>
              <div>
                <p>Phone</p>
                <strong>{activeOrder.dealerPhone || 'N/A'}</strong>
              </div>
              <div>
                <p>Email</p>
                <strong>{activeOrder.dealerEmail || 'N/A'}</strong>
              </div>
              <div>
                <p>GST Number</p>
                <strong>{activeOrder.dealerGstNumber || 'N/A'}</strong>
              </div>
            </div>

            <article className="report-card invoice-items-card">
              <h3>Invoice Items</h3>
              <div className="shortage-table-wrap">
                <table className="shortage-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>SKU</th>
                      <th>Qty</th>
                      <th>Unit Price</th>
                      <th>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeOrder.items.map((item) => (
                      <tr key={`${activeOrder.id}-${item.sku}`}>
                        <td>{item.model}</td>
                        <td>{item.sku}</td>
                        <td>{item.qty}</td>
                        <td>{formatCurrency(item.unitPrice)}</td>
                        <td>{formatCurrency(item.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            <div className="invoice-totals-grid">
              <div>
                <p>Subtotal</p>
                <strong>{formatCurrency(activeOrder.totals.subtotal)}</strong>
              </div>
              <div>
                <p>Tax</p>
                <strong>{formatCurrency(activeOrder.totals.tax)}</strong>
              </div>
              <div>
                <p>Delivery &amp; Handling</p>
                <strong>{formatCurrency(activeOrder.totals.handling)}</strong>
              </div>
              <div>
                <p>Grand Total</p>
                <strong>{formatCurrency(activeOrder.totals.grandTotal)}</strong>
              </div>
            </div>

            {activeOrder.dealerDeliveryAddress ? (
              <div className="shortage-good invoice-address">
                {`Delivery Address: ${activeOrder.dealerDeliveryAddress}`}
              </div>
            ) : null}

            <div className="invoice-modal-actions">
              <button
                type="button"
                className="workspace-outline-btn"
                onClick={() => setIsInvoiceModalOpen(false)}
                disabled={isInvoiceSending}
              >
                {invoiceModalMode === 'approval' ? 'Cancel' : 'Close'}
              </button>

              {invoiceModalMode === 'approval' ? (
                <button
                  type="button"
                  className="workspace-primary-btn"
                  onClick={() => void confirmInvoiceAndApprove()}
                  disabled={isInvoiceSending}
                >
                  {isInvoiceSending ? 'Sending Invoice...' : 'Approve & Send Invoice'}
                </button>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {isFeasibilityModalOpen ? (
        <div
          className="report-modal-backdrop"
          role="presentation"
          onClick={() => setIsFeasibilityModalOpen(false)}
        >
          <section
            className="report-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Feasibility report"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="report-modal-head">
              <div>
                <h2>Feasibility Report</h2>
                <p>Decision-focused feasibility summary for selected order</p>
              </div>
              <button
                type="button"
                className="report-close-btn"
                aria-label="Close feasibility report"
                onClick={() => setIsFeasibilityModalOpen(false)}
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="report-notice">{feasibilityNotice}</p>

            {isFeasibilityLoading ? (
              <div className="report-loading">Analyzing stock coverage and order readiness...</div>
            ) : feasibilityReport ? (
              <>
                <div className="report-kpi-grid">
                  <article className="report-kpi-card report-kpi-card-primary">
                    <p>Decision Signal</p>
                    <strong>{feasibilityReport.feasibilityStatus}</strong>
                    <span>
                      {reportHasShortage
                        ? 'Additional checks required before final approval.'
                        : 'Order is ready for approval flow.'}
                    </span>
                  </article>

                  <article className="report-kpi-card">
                    <p>Readiness Score</p>
                    <strong>{`${reportCoveragePercent}%`}</strong>
                    <div className="report-coverage-track" aria-hidden="true">
                      <span style={{ width: `${reportCoveragePercent}%` }} />
                    </div>
                    <span>{reportReadinessText}</span>
                  </article>

                  <article className="report-kpi-card">
                    <p>Shortage Units</p>
                    <strong>{reportShortageUnits}</strong>
                    <span>
                      {reportShortageUnits > 0
                        ? 'Manufacturing support needed for shortages.'
                        : 'No additional manufacturing load.'}
                    </span>
                  </article>

                  <article className="report-kpi-card">
                    <p>At-Risk Items</p>
                    <strong>{reportLowStockItems.length}</strong>
                    <span>
                      {reportLowStockItems.length > 0
                        ? 'Items require allocation or procurement attention.'
                        : 'No item-level stock risk detected.'}
                    </span>
                  </article>
                </div>

                <div className="report-card-grid">
                  <div className="report-summary-hero">
                    <div>
                      <p>Dealer</p>
                      <strong>{`${feasibilityReport.dealerName} (${feasibilityReport.dealerCode})`}</strong>
                    </div>
                    <div>
                      <p>Updated At</p>
                      <strong>{feasibilityReport.generatedAt}</strong>
                    </div>
                    <div>
                      <p>Order Reference</p>
                      <strong>{feasibilityReport.orderReference}</strong>
                    </div>
                    <div>
                      <p>Feasibility</p>
                      <strong>{feasibilityReport.feasibilityStatus}</strong>
                    </div>
                    <div>
                      <p>Shortage Units</p>
                      <strong>{feasibilityReport.manufacturingPlan.shortageUnits}</strong>
                    </div>
                  </div>

                  <article className="report-card">
                    <h3>Stock and Material Check</h3>
                    <div className="report-stat-grid">
                      <div>
                        <p>Product Items</p>
                        <strong>{feasibilityReport.inventorySnapshot.productItemCount}</strong>
                      </div>
                      <div>
                        <p>Raw Material Items</p>
                        <strong>{feasibilityReport.inventorySnapshot.rawMaterialItemCount}</strong>
                      </div>
                    </div>

                    {feasibilityReport.inventorySnapshot.lowStockItems.length > 0 ? (
                      <div className="shortage-table-wrap">
                        <table className="shortage-table">
                          <thead>
                            <tr>
                              <th>Type</th>
                              <th>Item</th>
                              <th>Required</th>
                              <th>Available</th>
                              <th>Gap</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {feasibilityReport.inventorySnapshot.lowStockItems.map((item) => (
                              <tr key={item.id}>
                                <td>{item.itemType === 'RAW_MATERIAL' ? 'Raw Material' : 'Product'}</td>
                                <td>{`${item.itemName} (${item.itemCode})`}</td>
                                <td>{`${item.requiredQty} ${item.unit}`}</td>
                                <td>{`${item.availableQty} ${item.unit}`}</td>
                                <td>{`${Math.max(toNumber(item.requiredQty) - toNumber(item.availableQty), 0)} ${item.unit}`}</td>
                                <td>
                                  <span
                                    className={
                                      toNumber(item.availableQty) < toNumber(item.requiredQty)
                                        ? 'shortage-badge shortage-badge-alert'
                                        : 'shortage-badge shortage-badge-ok'
                                    }
                                  >
                                    {item.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="shortage-good">
                        No shortages detected. Current stock can fulfill this order.
                      </p>
                    )}
                  </article>

                  <article className="report-card">
                    <h3>Decision Context</h3>
                    <div className="report-stat-grid">
                      <div>
                        <p>Pending Orders</p>
                        <strong>{feasibilityReport.salesSummary.pendingOrderCount}</strong>
                      </div>
                      <div>
                        <p>Approved Orders</p>
                        <strong>{feasibilityReport.salesSummary.approvedOrderCount}</strong>
                      </div>
                      <div>
                        <p>Rejected Orders</p>
                        <strong>{feasibilityReport.salesSummary.rejectedOrderCount}</strong>
                      </div>
                      <div>
                        <p>Pending Pipeline Value</p>
                        <strong>{formatCurrency(feasibilityReport.salesSummary.totalPendingValue)}</strong>
                      </div>
                    </div>
                    <p className="shortage-good">{`Data refreshed: ${feasibilityReport.salesSummary.lastUpdatedAt}`}</p>
                  </article>
                </div>

                <article className="report-recommendation">
                  <h3>Decision Recommendation</h3>
                  <p>{feasibilityReport.recommendation}</p>
                </article>
              </>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  )
}

export default AdminOrderPage