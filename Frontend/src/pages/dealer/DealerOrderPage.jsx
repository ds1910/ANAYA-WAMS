import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, apiRequest } from '../../auth/apiClient'
import CatalogPanel from '../../components/dealer/CatalogPanel'
import DealerDetailsForm from '../../components/dealer/DealerDetailsForm'
import DealerHeader from '../../components/dealer/DealerHeader'
import OrderItemsTable from '../../components/dealer/OrderItemsTable'
import OrderSummaryCard from '../../components/dealer/OrderSummaryCard'
import {
  createOrder,
  downloadInvoiceById,
  fetchMyInvoices,
  fetchMyOrders,
  fetchProducts,
  mapOrderStatusToLabel,
  ORDER_API_STATUSES,
} from '../../orders/orderClient'
import './DealerOrderPage.css'

const DELIVERY_HANDLING_FEE = 12500
const GST_RATE = 0.18
const CATALOG_REFRESH_INTERVAL_MS = 60000

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const DATE_LABEL_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
})

const REQUIRED_DEALER_FIELDS = [
  ['dealerName', 'Dealer name'],
  ['dealerCode', 'Dealer code'],
  ['contactPerson', 'Contact person'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['gstNumber', 'GST number'],
  ['deliveryAddress', 'Delivery address'],
]

const SORT_OPTIONS = {
  recommended: 'Recommended',
  priceAsc: 'Price: Low to High',
  priceDesc: 'Price: High to Low',
  stockDesc: 'Stock: High to Low',
  etaAsc: 'Delivery ETA: Fastest',
}

const INITIAL_DEALER_DETAILS = {
  dealerName: '',
  dealerCode: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstNumber: '',
  deliveryAddress: '',
  orderNote: '',
}

const HISTORY_STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: ORDER_API_STATUSES.PENDING, label: 'Pending' },
  { value: ORDER_API_STATUSES.APPROVED, label: 'Approved' },
  { value: ORDER_API_STATUSES.REJECTED, label: 'Rejected' },
  { value: ORDER_API_STATUSES.CANCELLED, label: 'Cancelled' },
]

function normalizeCatalogProduct(product, index) {
  const sku = String(product?.sku || '').trim().toUpperCase()

  return {
    name: String(product?.name || '').trim() || `Product ${index + 1}`,
    brand: String(product?.brand || '').trim() || 'N/A',
    variant: String(product?.variant || '').trim() || 'N/A',
    sku: sku || `SKU-${index + 1}`,
    segment: String(product?.segment || '').trim() || 'General',
    fuelType: String(product?.fuelType || '').trim() || 'N/A',
    transmission: String(product?.transmission || '').trim() || 'N/A',
    engine: String(product?.engine || '').trim() || 'N/A',
    power: String(product?.power || '').trim() || 'N/A',
    mileage: String(product?.mileage || '').trim() || 'N/A',
    seating: Number(product?.seating || 5),
    launchTag: String(product?.launchTag || '').trim() || 'LIVE',
    warehouse: String(product?.warehouse || '').trim() || 'Primary Hub',
    leadTimeDays: Number(product?.leadTimeDays ?? 14),
    demandIndex: Number(product?.demandIndex ?? 0),
    price: Number(product?.unitPrice ?? 0),
    stock: Number(product?.stockQty ?? 0),
    isActive: product?.isActive !== false,
  }
}

function formatAddressFromUser(address) {
  if (!address || typeof address !== 'object') {
    return ''
  }

  return [address.line1, address.city, address.state, address.pincode, address.country]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ')
}

function mergeDealerDetailsFromUser(previousDetails, user) {
  if (!user || typeof user !== 'object') {
    return previousDetails
  }

  return {
    ...previousDetails,
    dealerName: String(user.name || previousDetails.dealerName || '').trim(),
    dealerCode: String(user.dealerCode || previousDetails.dealerCode || '').trim().toUpperCase(),
    phone: String(user.phone || previousDetails.phone || '').trim(),
    email: String(user.email || previousDetails.email || '').trim().toLowerCase(),
    deliveryAddress: formatAddressFromUser(user.address) || previousDetails.deliveryAddress,
  }
}

function normalizeOrderHistoryRecord(order, index = 0) {
  const items = Array.isArray(order?.items) ? order.items : []

  return {
    id: order?._id || order?.id || `history-${index}`,
    orderReference: order?.orderReference || `ORD-${index + 1}`,
    status: String(order?.status || ORDER_API_STATUSES.PENDING).trim().toUpperCase(),
    statusLabel: mapOrderStatusToLabel(order?.status),
    placedAt: order?.placedAt || order?.createdAt || '',
    itemCount: items.reduce((sum, item) => sum + Number(item?.quantity || 0), 0),
    grandTotal: Number(order?.totals?.grandTotal ?? 0),
    adminRemark: String(order?.adminAction?.adminRemark || '').trim(),
  }
}

function normalizeInvoiceRecord(invoice, index = 0) {
  const status = String(invoice?.status || 'SENT').trim().toUpperCase()

  return {
    id: invoice?._id || invoice?.id || `invoice-${index}`,
    invoiceNumber: String(invoice?.invoiceNumber || '').trim() || `INV-${index + 1}`,
    orderReference:
      String(invoice?.orderReference || invoice?.order?.orderReference || '').trim() ||
      `ORD-${index + 1}`,
    status,
    statusLabel: status === 'SENT' ? 'Sent' : 'Draft',
    generatedAt: invoice?.generatedAt || invoice?.createdAt || '',
    dealerCode:
      String(invoice?.dealerSnapshot?.dealerCode || invoice?.dealer?.dealerCode || '').trim() ||
      'N/A',
    grandTotal: Number(invoice?.totals?.grandTotal ?? 0),
  }
}

function getHistoryStatusClass(status) {
  if (status === ORDER_API_STATUSES.APPROVED) {
    return 'order-history-status order-history-status-approved'
  }

  if (status === ORDER_API_STATUSES.REJECTED) {
    return 'order-history-status order-history-status-rejected'
  }

  if (status === ORDER_API_STATUSES.CANCELLED) {
    return 'order-history-status order-history-status-cancelled'
  }

  return 'order-history-status order-history-status-pending'
}

function getInvoiceStatusClass(status) {
  const normalized = String(status || '').trim().toUpperCase()

  if (normalized === 'SENT') {
    return 'order-history-status order-history-status-approved'
  }

  return 'order-history-status order-history-status-pending'
}

function addDays(daysToAdd) {
  const date = new Date()
  date.setDate(date.getDate() + daysToAdd)
  return date.toISOString().slice(0, 10)
}

function formatIsoDateToLabel(isoDate) {
  if (!isoDate) {
    return 'N/A'
  }

  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return 'N/A'
  }

  return DATE_LABEL_FORMATTER.format(parsed)
}

function DealerOrderPage({ currentUser = null, onSessionExpired }) {
  const catalogSectionRef = useRef(null)
  const workspaceSectionRef = useRef(null)
  const summarySectionRef = useRef(null)

  const [catalogProducts, setCatalogProducts] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('ALL')
  const [sortBy, setSortBy] = useState('recommended')
  const [catalogTimestamp, setCatalogTimestamp] = useState(() => new Date())
  const [dealerDetails, setDealerDetails] = useState(INITIAL_DEALER_DETAILS)
  const [cartItems, setCartItems] = useState([])
  const [historyStatusFilter, setHistoryStatusFilter] = useState('ALL')
  const [orderHistory, setOrderHistory] = useState([])
  const [invoices, setInvoices] = useState([])
  const [errors, setErrors] = useState([])
  const [feedback, setFeedback] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCatalogLoading, setIsCatalogLoading] = useState(false)
  const [isOrderHistoryLoading, setIsOrderHistoryLoading] = useState(false)
  const [isInvoicesLoading, setIsInvoicesLoading] = useState(false)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState('')
  const [activeInvoicePreview, setActiveInvoicePreview] = useState(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [latestPayload, setLatestPayload] = useState(null)
  const [showOrderPopup, setShowOrderPopup] = useState(false)

  const handleSessionFailure = (error) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }

      return true
    }

    return false
  }

  const loadCatalog = async () => {
    setIsCatalogLoading(true)

    try {
      const products = await fetchProducts()
      const liveCatalog = Array.isArray(products)
        ? products
            .filter((item) => item?.isActive !== false)
            .map((product, index) => normalizeCatalogProduct(product, index))
        : []

      setCatalogProducts(liveCatalog)
      setCatalogTimestamp(new Date())
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setCatalogProducts([])
      setFeedback(error.message || 'Catalog service unavailable.')
    } finally {
      setIsCatalogLoading(false)
    }
  }

  const loadMyOrders = async (statusFilter = historyStatusFilter) => {
    setIsOrderHistoryLoading(true)

    try {
      const normalizedStatus = statusFilter === 'ALL' ? '' : statusFilter
      const orders = await fetchMyOrders(normalizedStatus)
      const normalizedOrders = orders
        .map((order, index) => normalizeOrderHistoryRecord(order, index))
        .sort((left, right) => new Date(right.placedAt) - new Date(left.placedAt))

      setOrderHistory(normalizedOrders)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setOrderHistory([])
      setFeedback(error.message || 'Could not load order history.')
    } finally {
      setIsOrderHistoryLoading(false)
    }
  }

  const loadMyInvoices = async () => {
    setIsInvoicesLoading(true)

    try {
      const backendInvoices = await fetchMyInvoices()
      const normalizedInvoices = backendInvoices
        .map((invoice, index) => normalizeInvoiceRecord(invoice, index))
        .sort((left, right) => new Date(right.generatedAt) - new Date(left.generatedAt))

      setInvoices(normalizedInvoices)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setInvoices([])
      setFeedback(error.message || 'Could not load invoices right now.')
    } finally {
      setIsInvoicesLoading(false)
    }
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)

    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        fallbackMessage: 'Unable to sign out.',
      })
    } catch {
      // No-op: always force local session reset below.
    } finally {
      setIsLoggingOut(false)

      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }
    }
  }

  const handleDownloadInvoice = async (invoice) => {
    if (!invoice || !invoice.id) {
      return
    }

    setDownloadingInvoiceId(invoice.id)

    try {
      const downloaded = await downloadInvoiceById(invoice.id)
      const objectUrl = window.URL.createObjectURL(downloaded.blob)
      const anchor = document.createElement('a')

      anchor.href = objectUrl
      anchor.download = downloaded.fileName || `${invoice.invoiceNumber.toLowerCase()}.html`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.URL.revokeObjectURL(objectUrl)

      setFeedback(`Invoice ${invoice.invoiceNumber} downloaded successfully.`)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to download invoice right now.')
    } finally {
      setDownloadingInvoiceId('')
    }
  }

  const handleOpenInvoicePreview = (invoice) => {
    if (!invoice || !invoice.id) {
      return
    }

    setActiveInvoicePreview(invoice)
  }

  useEffect(() => {
    setDealerDetails((previous) => mergeDealerDetailsFromUser(previous, currentUser))
  }, [currentUser])

  useEffect(() => {
    void loadCatalog()
    void loadMyOrders('ALL')
    void loadMyInvoices()

    const interval = window.setInterval(() => {
      void loadCatalog()
    }, CATALOG_REFRESH_INTERVAL_MS)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    void loadMyOrders(historyStatusFilter)
  }, [historyStatusFilter])

  useEffect(() => {
    if (!catalogProducts.length) {
      return
    }

    let removedOutOfStockItems = []
    let didAdjustItems = false

    setCartItems((currentItems) => {
      if (!currentItems.length) {
        return currentItems
      }

      const stockBySku = new Map(
        catalogProducts.map((product) => [
          product.sku,
          Math.max(0, Number(product.stock || 0)),
        ]),
      )

      const nextItems = currentItems.flatMap((item) => {
        const latestStock = stockBySku.has(item.sku)
          ? stockBySku.get(item.sku)
          : Math.max(0, Number(item.stock || 0))

        if (latestStock <= 0) {
          removedOutOfStockItems.push(item.productName)
          didAdjustItems = true
          return []
        }

        const nextQuantity = Math.min(Math.max(1, Number(item.quantity || 1)), latestStock)

        if (latestStock !== item.stock || nextQuantity !== item.quantity) {
          didAdjustItems = true
        }

        return [
          {
            ...item,
            stock: latestStock,
            quantity: nextQuantity,
          },
        ]
      })

      return didAdjustItems ? nextItems : currentItems
    })

    if (removedOutOfStockItems.length) {
      const uniqueNames = [...new Set(removedOutOfStockItems)]
      const previewNames = uniqueNames.slice(0, 3).join(', ')
      const remainingCount = uniqueNames.length - Math.min(uniqueNames.length, 3)
      const remainingLabel = remainingCount > 0 ? ` and ${remainingCount} more` : ''

      setFeedback(`${previewNames}${remainingLabel} removed from cart because stock is now 0 (Out of Stock).`)
    }
  }, [catalogProducts])

  useEffect(() => {
    if (!showOrderPopup) {
      return undefined
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowOrderPopup(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showOrderPopup])

  useEffect(() => {
    if (!activeInvoicePreview) {
      return undefined
    }

    const onKeyDown = (event) => {
      if (
        event.key === 'Escape' &&
        downloadingInvoiceId !== activeInvoicePreview.id
      ) {
        setActiveInvoicePreview(null)
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeInvoicePreview, downloadingInvoiceId])

  const segmentOptions = useMemo(
    () => ['ALL', ...new Set(catalogProducts.map((product) => product.segment))],
    [catalogProducts],
  )

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    const searchedProducts = catalogProducts.filter((product) => {
      if (!normalizedSearch) {
        return true
      }

      return (
        product.name.toLowerCase().includes(normalizedSearch) ||
        product.brand.toLowerCase().includes(normalizedSearch) ||
        product.sku.toLowerCase().includes(normalizedSearch) ||
        product.variant.toLowerCase().includes(normalizedSearch) ||
        product.fuelType.toLowerCase().includes(normalizedSearch)
      )
    })

    const segmentFilteredProducts =
      segmentFilter === 'ALL'
        ? searchedProducts
        : searchedProducts.filter((product) => product.segment === segmentFilter)

    const sortedProducts = [...segmentFilteredProducts]

    if (sortBy === 'priceAsc') {
      sortedProducts.sort((a, b) => a.price - b.price)
    } else if (sortBy === 'priceDesc') {
      sortedProducts.sort((a, b) => b.price - a.price)
    } else if (sortBy === 'stockDesc') {
      sortedProducts.sort((a, b) => b.stock - a.stock)
    } else if (sortBy === 'etaAsc') {
      sortedProducts.sort((a, b) => a.leadTimeDays - b.leadTimeDays)
    } else {
      sortedProducts.sort((a, b) => b.demandIndex - a.demandIndex)
    }

    return sortedProducts
  }, [catalogProducts, searchTerm, segmentFilter, sortBy])

  const formattedCatalogTime = useMemo(
    () =>
      new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(catalogTimestamp),
    [catalogTimestamp],
  )

  const subtotal = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0),
    [cartItems],
  )
  const tax = Math.round(subtotal * GST_RATE)
  const deliveryHandling = cartItems.length > 0 ? DELIVERY_HANDLING_FEE : 0
  const grandTotal = subtotal + tax + deliveryHandling

  const dealerCompletionPercent = useMemo(() => {
    const completedFields = REQUIRED_DEALER_FIELDS.filter(([field]) =>
      dealerDetails[field].trim(),
    ).length

    return Math.round((completedFields / REQUIRED_DEALER_FIELDS.length) * 100)
  }, [dealerDetails])

  const missingDealerFieldCount = useMemo(
    () => REQUIRED_DEALER_FIELDS.filter(([field]) => !dealerDetails[field].trim()).length,
    [dealerDetails],
  )

  const readyItemsCount = useMemo(
    () =>
      cartItems.filter((item) => {
        const hasDates = Boolean(item.requiredDate && item.expectedDate)
        const validDates = hasDates ? item.expectedDate >= item.requiredDate : false
        const validQuantity = item.quantity > 0 && item.quantity <= item.stock

        return hasDates && validDates && validQuantity
      }).length,
    [cartItems],
  )

  const itemReadinessPercent = cartItems.length
    ? Math.round((readyItemsCount / cartItems.length) * 100)
    : 0

  const orderReadinessPercent = Math.round(
    dealerCompletionPercent * 0.45 + itemReadinessPercent * 0.55,
  )

  const dispatchWindow = useMemo(() => {
    if (!cartItems.length) {
      return 'No items selected'
    }

    const expectedDates = cartItems
      .map((item) => item.expectedDate)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))

    if (!expectedDates.length) {
      return 'Expected dates pending'
    }

    const firstDate = formatIsoDateToLabel(expectedDates[0])
    const lastDate = formatIsoDateToLabel(expectedDates[expectedDates.length - 1])

    return firstDate === lastDate ? firstDate : `${firstDate} - ${lastDate}`
  }, [cartItems])

  const getQuantityInOrder = (sku) => {
    const item = cartItems.find((cartItem) => cartItem.sku === sku)
    return item ? item.quantity : 0
  }

  const handleAddToOrder = (product) => {
    if (!product || Number(product.stock || 0) <= 0) {
      setFeedback(`${product?.name || 'Selected product'} is currently out of stock and cannot be added.`)
      return
    }

    setFeedback('')
    setErrors([])

    setCartItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.sku === product.sku)

      if (existingItem) {
        return currentItems.map((item) =>
          item.sku === product.sku
            ? {
                ...item,
                quantity: Math.min(item.quantity + 1, item.stock),
              }
            : item,
        )
      }

      return [
        ...currentItems,
        {
          sku: product.sku,
          productName: product.name,
          brand: product.brand,
          variant: product.variant,
          segment: product.segment,
          fuelType: product.fuelType,
          transmission: product.transmission,
          engine: product.engine,
          mileage: product.mileage,
          seating: product.seating,
          launchTag: product.launchTag,
          unitPrice: product.price,
          stock: product.stock,
          quantity: 1,
          requiredDate: addDays(Math.max(product.leadTimeDays - 4, 4)),
          expectedDate: addDays(product.leadTimeDays),
          note: '',
        },
      ]
    })
  }

  const handleUpdateItem = (sku, key, value) => {
    setCartItems((currentItems) =>
      currentItems.map((item) => {
        if (item.sku !== sku) {
          return item
        }

        if (key === 'quantity') {
          const numericValue = Number.parseInt(value, 10)
          const safeQuantity = Number.isNaN(numericValue)
            ? 1
            : Math.min(Math.max(numericValue, 1), item.stock)

          return { ...item, quantity: safeQuantity }
        }

        return { ...item, [key]: value }
      }),
    )
  }

  const handleRemoveItem = (sku) => {
    setCartItems((currentItems) => currentItems.filter((item) => item.sku !== sku))
  }

  const handleDealerFieldChange = (field, value) => {
    setDealerDetails((currentDetails) => ({ ...currentDetails, [field]: value }))
  }

  const validateOrder = () => {
    const nextErrors = []

    if (cartItems.length === 0) {
      nextErrors.push('At least one product must be selected from the catalog.')
    }

    cartItems.forEach((item) => {
      if (!item.requiredDate) {
        nextErrors.push(`Required date is missing for ${item.productName}.`)
      }

      if (!item.expectedDate) {
        nextErrors.push(`Expected date is missing for ${item.productName}.`)
      }

      if (item.expectedDate && item.requiredDate && item.expectedDate < item.requiredDate) {
        nextErrors.push(`Expected date must be on or after required date for ${item.productName}.`)
      }

      if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > item.stock) {
        nextErrors.push(`Quantity for ${item.productName} must be between 1 and ${item.stock}.`)
      }
    })

    REQUIRED_DEALER_FIELDS.forEach(([field, label]) => {
      if (!dealerDetails[field].trim()) {
        nextErrors.push(`${label} is required.`)
      }
    })

    if (dealerDetails.email && !/^\S+@\S+\.\S+$/.test(dealerDetails.email)) {
      nextErrors.push('Email format is invalid.')
    }

    if (dealerDetails.phone && !/^[0-9+\-\s()]{8,20}$/.test(dealerDetails.phone)) {
      nextErrors.push('Phone format is invalid.')
    }

    return nextErrors
  }

  const handlePlaceOrder = async () => {
    const validationErrors = validateOrder()

    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      setFeedback('Please fix the highlighted validation issues before placing the order.')
      return
    }

    setErrors([])
    setIsSubmitting(true)

    try {
      const orderReference = `ANAYA-${Date.now().toString().slice(-7)}`

      const payload = {
        productType: 'FINISHED_CAR',
        orderReference,
        dealerDetails: {
          dealerName: dealerDetails.dealerName,
          dealerCode: dealerDetails.dealerCode,
          contactPerson: dealerDetails.contactPerson,
          phone: dealerDetails.phone,
          email: dealerDetails.email,
          gstNumber: dealerDetails.gstNumber,
          deliveryAddress: dealerDetails.deliveryAddress,
        },
        items: cartItems.map((item) => ({
          sku: item.sku,
          productName: item.productName,
          brand: item.brand,
          segment: item.segment,
          fuelType: item.fuelType,
          transmission: item.transmission,
          engine: item.engine,
          mileage: item.mileage,
          seating: item.seating,
          quantity: item.quantity,
          requiredDate: item.requiredDate,
          expectedDate: item.expectedDate,
          unitPrice: item.unitPrice,
          note: item.note,
        })),
        totals: {
          subtotal,
          tax,
          deliveryHandling,
          grandTotal,
        },
        marketSnapshot: {
          sortBy,
          segmentFilter,
          catalogLastUpdatedAt: catalogTimestamp.toISOString(),
        },
        orderNote: dealerDetails.orderNote,
        placedAt: new Date().toISOString(),
      }

      const createdOrder = await createOrder(payload)

      setLatestPayload(createdOrder || payload)
      setFeedback(`Order ${createdOrder?.orderReference || orderReference} placed successfully.`)
      setShowOrderPopup(true)
      setCartItems([])
      setDealerDetails((previous) => ({
        ...previous,
        orderNote: '',
      }))

      await loadMyOrders(historyStatusFilter)
      await loadMyInvoices()
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setFeedback(error.message || 'Unable to place order right now.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="dealer-page">
      <DealerHeader onLogout={handleLogout} isLoggingOut={isLoggingOut} />

      <main className="dealer-main">
        <div ref={catalogSectionRef}>
          <CatalogPanel
            products={filteredProducts}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            segmentFilter={segmentFilter}
            onSegmentFilterChange={setSegmentFilter}
            segmentOptions={segmentOptions}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            sortOptions={SORT_OPTIONS}
            catalogUpdatedAt={formattedCatalogTime}
            onAddToOrder={handleAddToOrder}
            getQuantityInOrder={getQuantityInOrder}
          />
        </div>

        <section className="order-workspace" ref={workspaceSectionRef}>
          <div className="order-section-head">
            <div>
              <h1>Dealer Order Placement</h1>
              <p>Select products, set delivery dates, and submit complete order details.</p>
            </div>
            <span className="item-count-pill">{cartItems.length} items selected</span>
          </div>

          {isCatalogLoading ? <p className="catalog-loading-note">Refreshing live catalog...</p> : null}

          {feedback ? <p className="feedback-banner">{feedback}</p> : null}

          {errors.length ? (
            <div className="error-panel" role="alert">
              <h3>Validation checklist</h3>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <OrderItemsTable
            items={cartItems}
            onUpdateItem={handleUpdateItem}
            onRemoveItem={handleRemoveItem}
          />

          {cartItems.length > 0 ? (
            <div className="details-summary-layout">
              <DealerDetailsForm
                dealerDetails={dealerDetails}
                onFieldChange={handleDealerFieldChange}
                completionPercent={dealerCompletionPercent}
                lockDealerCode={Boolean(currentUser?.dealerCode)}
              />

              <div ref={summarySectionRef}>
                <OrderSummaryCard
                  itemCount={cartItems.length}
                  readyItemsCount={readyItemsCount}
                  missingDealerFields={missingDealerFieldCount}
                  orderReadinessPercent={orderReadinessPercent}
                  dispatchWindow={dispatchWindow}
                  validationIssueCount={errors.length}
                  subtotal={subtotal}
                  tax={tax}
                  deliveryHandling={deliveryHandling}
                  grandTotal={grandTotal}
                  isSubmitting={isSubmitting}
                  onPlaceOrder={handlePlaceOrder}
                />
              </div>
            </div>
          ) : (
            <section className="order-start-prompt" aria-label="Order start guidance">
              <h2>Catalog Focus Mode</h2>
              <p>
                Browse vehicles and add products to begin order configuration. Dealer details and
                checkout will appear after you add at least one vehicle.
              </p>
              <small>Catalog updated: {formattedCatalogTime}</small>
            </section>
          )}

          <section className="dealer-history-card">
            <div className="dealer-history-head">
              <div className="section-title-wrap">
                <h2>My Orders</h2>
                <p>Track pending, approved, and rejected orders in real time.</p>
              </div>

              <div className="dealer-history-actions">
                <select
                  value={historyStatusFilter}
                  onChange={(event) => setHistoryStatusFilter(event.target.value)}
                  aria-label="Filter my orders by status"
                >
                  {HISTORY_STATUS_FILTERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="history-refresh-btn"
                  onClick={() => loadMyOrders(historyStatusFilter)}
                  disabled={isOrderHistoryLoading}
                >
                  {isOrderHistoryLoading ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>

            {isOrderHistoryLoading ? (
              <p className="dealer-history-loading">Loading your order history...</p>
            ) : orderHistory.length === 0 ? (
              <p className="dealer-history-empty">No orders found for this filter yet.</p>
            ) : (
              <div className="dealer-history-table-wrap">
                <table className="dealer-history-table">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Status</th>
                      <th>Placed</th>
                      <th>Items</th>
                      <th className="align-right">Total</th>
                      <th>Admin Remark</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderHistory.map((order) => (
                      <tr key={order.id}>
                        <td>{order.orderReference}</td>
                        <td>
                          <span className={getHistoryStatusClass(order.status)}>{order.statusLabel}</span>
                        </td>
                        <td>{formatIsoDateToLabel(order.placedAt)}</td>
                        <td>{order.itemCount}</td>
                        <td className="align-right">{CURRENCY_FORMATTER.format(order.grandTotal)}</td>
                        <td>{order.adminRemark || 'No remark'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="dealer-history-card">
            <div className="dealer-history-head">
              <div className="section-title-wrap">
                <h2>My Invoices</h2>
                <p>Invoices sent by admin after order approval are listed here.</p>
              </div>

              <div className="dealer-history-actions">
                <button
                  type="button"
                  className="history-refresh-btn"
                  onClick={() => void loadMyInvoices()}
                  disabled={isInvoicesLoading}
                >
                  {isInvoicesLoading ? 'Refreshing...' : 'Refresh Invoices'}
                </button>
              </div>
            </div>

            {isInvoicesLoading ? (
              <p className="dealer-history-loading">Loading your invoices...</p>
            ) : invoices.length === 0 ? (
              <p className="dealer-history-empty">
                No invoices available yet. Approved orders will appear here once admin sends invoice.
              </p>
            ) : (
              <div className="dealer-history-table-wrap">
                <table className="dealer-history-table">
                  <thead>
                    <tr>
                      <th>Invoice Number</th>
                      <th>Order Reference</th>
                      <th>Issued</th>
                      <th>Status</th>
                      <th>Dealer Code</th>
                      <th className="align-right">Total</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => (
                      <tr key={invoice.id}>
                        <td>{invoice.invoiceNumber}</td>
                        <td>{invoice.orderReference}</td>
                        <td>{formatIsoDateToLabel(invoice.generatedAt)}</td>
                        <td>
                          <span className={getInvoiceStatusClass(invoice.status)}>
                            {invoice.statusLabel}
                          </span>
                        </td>
                        <td>{invoice.dealerCode}</td>
                        <td className="align-right">{CURRENCY_FORMATTER.format(invoice.grandTotal)}</td>
                        <td>
                          <div className="invoice-action-group">
                            <button
                              type="button"
                              className="history-outline-btn invoice-view-btn"
                              onClick={() => handleOpenInvoicePreview(invoice)}
                            >
                              View Invoice
                            </button>

                            <button
                              type="button"
                              className="history-refresh-btn invoice-download-btn"
                              onClick={() => void handleDownloadInvoice(invoice)}
                              disabled={downloadingInvoiceId === invoice.id}
                            >
                              {downloadingInvoiceId === invoice.id ? 'Downloading...' : 'Download'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      </main>

      {activeInvoicePreview ? (
        <div
          className="dealer-invoice-modal-backdrop"
          role="presentation"
          onClick={() => {
            if (downloadingInvoiceId !== activeInvoicePreview.id) {
              setActiveInvoicePreview(null)
            }
          }}
        >
          <section
            className="dealer-invoice-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Invoice preview"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dealer-invoice-modal-head">
              <div>
                <h2>Invoice Preview</h2>
                <p>Review invoice details and download if required.</p>
              </div>

              <button
                type="button"
                className="history-outline-btn"
                onClick={() => setActiveInvoicePreview(null)}
                disabled={downloadingInvoiceId === activeInvoicePreview.id}
              >
                Close
              </button>
            </div>

            <article className="dealer-invoice-preview-card">
              <div className="dealer-invoice-preview-top">
                <div>
                  <p>Invoice Number</p>
                  <strong>{activeInvoicePreview.invoiceNumber}</strong>
                </div>

                <span className={getInvoiceStatusClass(activeInvoicePreview.status)}>
                  {activeInvoicePreview.statusLabel}
                </span>
              </div>

              <div className="dealer-invoice-preview-grid">
                <div>
                  <p>Order Reference</p>
                  <strong>{activeInvoicePreview.orderReference}</strong>
                </div>
                <div>
                  <p>Issued On</p>
                  <strong>{formatIsoDateToLabel(activeInvoicePreview.generatedAt)}</strong>
                </div>
                <div>
                  <p>Dealer Code</p>
                  <strong>{activeInvoicePreview.dealerCode}</strong>
                </div>
                <div>
                  <p>Grand Total</p>
                  <strong>{CURRENCY_FORMATTER.format(activeInvoicePreview.grandTotal)}</strong>
                </div>
              </div>
            </article>

            <div className="dealer-invoice-modal-actions">
              <button
                type="button"
                className="history-refresh-btn invoice-download-btn"
                onClick={() => void handleDownloadInvoice(activeInvoicePreview)}
                disabled={downloadingInvoiceId === activeInvoicePreview.id}
              >
                {downloadingInvoiceId === activeInvoicePreview.id
                  ? 'Downloading...'
                  : 'Download Invoice'}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {showOrderPopup ? (
        <div
          className="order-submit-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Order submission confirmation"
        >
          <div className="order-submit-modal">
            <h2>Order Submitted</h2>
            <p>Order is submitted and you will get update soon.</p>
            {latestPayload ? <small>Reference: {latestPayload.orderReference}</small> : null}
            <button type="button" onClick={() => setShowOrderPopup(false)}>
              Close
            </button>
          </div>
        </div>
      ) : null}

      <footer className="mobile-shortcuts" aria-label="Mobile shortcuts">
        <button
          type="button"
          onClick={() => catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          Catalog
        </button>
        <button
          type="button"
          onClick={() => workspaceSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          Order
        </button>
        <button
          type="button"
          onClick={() => summarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          Summary
        </button>
      </footer>
    </div>
  )
}

export default DealerOrderPage
