import { ApiError, apiRequest } from '../auth/apiClient'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

export const ORDER_API_STATUSES = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
}

export function mapOrderStatusToLabel(status) {
  const normalized = String(status || '').trim().toUpperCase()

  if (normalized === ORDER_API_STATUSES.PENDING) {
    return 'Pending Review'
  }

  if (normalized === ORDER_API_STATUSES.APPROVED) {
    return 'Approved'
  }

  if (normalized === ORDER_API_STATUSES.REJECTED) {
    return 'Rejected'
  }

  if (normalized === ORDER_API_STATUSES.CANCELLED) {
    return 'Cancelled'
  }

  return normalized || 'Pending Review'
}

export async function fetchProducts() {
  const payload = await apiRequest('/products', {
    fallbackMessage: 'Unable to load product catalog.',
  })

  return Array.isArray(payload?.data) ? payload.data : []
}

export async function fetchMyOrders(status = '') {
  const normalizedStatus = String(status || '').trim().toUpperCase()
  const query = normalizedStatus ? `?status=${normalizedStatus}` : ''

  const payload = await apiRequest(`/orders/my${query}`, {
    fallbackMessage: 'Unable to load your orders.',
  })

  return Array.isArray(payload?.data) ? payload.data : []
}

export async function createOrder(payload) {
  const responsePayload = await apiRequest('/orders', {
    method: 'POST',
    body: payload,
    fallbackMessage: 'Unable to place order.',
  })

  return responsePayload?.data || null
}

export async function fetchOrders(status = '') {
  const normalizedStatus = String(status || '').trim().toUpperCase()
  const query = normalizedStatus ? `?status=${normalizedStatus}` : ''

  const payload = await apiRequest(`/orders${query}`, {
    fallbackMessage: 'Unable to load orders.',
  })

  return Array.isArray(payload?.data) ? payload.data : []
}

export async function fetchPendingOrders() {
  const payload = await apiRequest('/orders/pending', {
    fallbackMessage: 'Unable to load pending orders.',
  })

  return Array.isArray(payload?.data) ? payload.data : []
}

export async function updateOrderStatus(orderId, status, adminRemark = '') {
  const payload = await apiRequest(`/orders/${orderId}/status`, {
    method: 'PATCH',
    body: {
      status,
      adminRemark,
    },
    fallbackMessage: 'Unable to update order status.',
  })

  return {
    data: payload?.data || null,
    message: String(payload?.message || '').trim(),
    stockSync: payload?.stockSync || null,
    invoice: payload?.invoice || null,
  }
}

export async function fetchMyInvoices() {
  const payload = await apiRequest('/invoices/my', {
    fallbackMessage: 'Unable to load invoices.',
  })

  return Array.isArray(payload?.data) ? payload.data : []
}

function extractErrorMessage(payload, fallbackMessage) {
  if (payload && typeof payload === 'object') {
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message
    }

    if (typeof payload.error === 'string' && payload.error.trim()) {
      return payload.error
    }
  }

  return fallbackMessage
}

function extractFileNameFromContentDisposition(contentDisposition, fallbackName) {
  const header = String(contentDisposition || '')
  const match = header.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)/i)

  if (!match || !match[1]) {
    return fallbackName
  }

  return decodeURIComponent(match[1]).trim()
}

export async function downloadInvoiceById(invoiceId) {
  const normalizedInvoiceId = String(invoiceId || '').trim()

  if (!normalizedInvoiceId) {
    throw new Error('Invoice id is required to download invoice.')
  }

  let response

  try {
    response = await fetch(
      `${API_BASE_URL}/invoices/${encodeURIComponent(normalizedInvoiceId)}/download`,
      {
        method: 'GET',
        credentials: 'include',
      },
    )
  } catch {
    throw new ApiError('Unable to connect to backend service.', 0, null)
  }

  if (!response.ok) {
    let payload = null

    try {
      payload = await response.json()
    } catch {
      payload = null
    }

    throw new ApiError(
      extractErrorMessage(payload, 'Unable to download invoice.'),
      response.status,
      payload,
    )
  }

  const blob = await response.blob()
  const fileName = extractFileNameFromContentDisposition(
    response.headers.get('content-disposition'),
    `${normalizedInvoiceId}.html`,
  )

  return {
    blob,
    fileName,
  }
}

export async function fetchOrderFeasibilityReport(orderId) {
  const normalizedOrderId = String(orderId || '').trim()

  if (!normalizedOrderId) {
    throw new Error('Order id is required for feasibility report.')
  }

  const payload = await apiRequest(
    `/decision-reports/feasibility?orderId=${encodeURIComponent(normalizedOrderId)}`,
    {
      fallbackMessage: 'Could not load feasibility report from backend.',
    },
  )

  return payload?.data || null
}
