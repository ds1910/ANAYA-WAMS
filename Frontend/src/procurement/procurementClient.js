import { apiRequest } from '../auth/apiClient'

const PROCUREMENT_BASE_PATH = '/supplier-procurement'

function createQueryString(params = {}) {
  const query = new URLSearchParams()

  Object.entries(params).forEach(([key, value]) => {
    const normalizedValue = String(value ?? '').trim()

    if (normalizedValue) {
      query.set(key, normalizedValue)
    }
  })

  const queryString = query.toString()
  return queryString ? `?${queryString}` : ''
}

function extractArray(payload) {
  return Array.isArray(payload?.data) ? payload.data : []
}

export async function fetchSuppliersForProcurement() {
  const payload = await apiRequest('/suppliers', {
    fallbackMessage: 'Unable to load suppliers right now.',
  })

  return extractArray(payload)
}

export async function fetchRawMaterialsForProcurement() {
  const payload = await apiRequest('/raw-materials', {
    fallbackMessage: 'Unable to load raw materials right now.',
  })

  return extractArray(payload)
}

export async function createAdminSupplierRequest(requestPayload) {
  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/requests`, {
    method: 'POST',
    body: requestPayload,
    fallbackMessage: 'Unable to create supplier request right now.',
  })

  const records = Array.isArray(payload?.records)
    ? payload.records
    : Array.isArray(payload?.data)
      ? payload.data
      : payload?.data
        ? [payload.data]
        : []

  return {
    data: payload?.data || null,
    records,
    count: Number(payload?.count || records.length || 0),
    message: String(payload?.message || '').trim(),
  }
}

export async function fetchAdminSupplierRequests({ scope = '', status = '', supplierId = '' } = {}) {
  const queryString = createQueryString({ scope, status, supplierId })

  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/requests${queryString}`, {
    fallbackMessage: 'Unable to load supplier requests right now.',
  })

  return extractArray(payload)
}

export async function fetchSupplierRequests({ scope = 'current', status = '' } = {}) {
  const queryString = createQueryString({ scope, status })

  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/requests/my${queryString}`, {
    fallbackMessage: 'Unable to load your supplier requests right now.',
  })

  return extractArray(payload)
}

export async function submitSupplierQuotation(quotationPayload) {
  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/quotations`, {
    method: 'POST',
    body: quotationPayload,
    fallbackMessage: 'Unable to submit quotation right now.',
  })

  return payload?.data || null
}

export async function fetchAdminSupplierQuotations({ status = '', supplierId = '', requestId = '' } = {}) {
  const queryString = createQueryString({ status, supplierId, requestId })

  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/quotations${queryString}`, {
    fallbackMessage: 'Unable to load supplier quotations right now.',
  })

  return extractArray(payload)
}

export async function fetchSupplierQuotations({ status = '' } = {}) {
  const queryString = createQueryString({ status })

  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/quotations/my${queryString}`, {
    fallbackMessage: 'Unable to load your quotations right now.',
  })

  return extractArray(payload)
}

export async function decideAdminSupplierQuotation(quotationId, { decision, remark = '' }) {
  const payload = await apiRequest(`${PROCUREMENT_BASE_PATH}/quotations/${quotationId}/decision`, {
    method: 'PATCH',
    body: {
      decision,
      remark,
    },
    fallbackMessage: 'Unable to update quotation decision right now.',
  })

  return payload?.data || null
}
