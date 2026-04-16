const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

function buildApiUrl(path) {
  const normalizedPath = String(path || '').trim()

  if (!normalizedPath) {
    return API_BASE_URL
  }

  if (/^https?:\/\//i.test(normalizedPath)) {
    return normalizedPath
  }

  return `${API_BASE_URL}/${normalizedPath.replace(/^\/+/, '')}`
}

function extractMessage(payload, fallbackMessage) {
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

async function readPayloadSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    credentials = 'include',
    fallbackMessage,
  } = options

  const requestInit = {
    method,
    credentials,
    headers: {
      ...headers,
    },
  }

  if (body !== undefined) {
    requestInit.body = typeof body === 'string' ? body : JSON.stringify(body)
    if (!requestInit.headers['Content-Type']) {
      requestInit.headers['Content-Type'] = 'application/json'
    }
  }

  let response

  try {
    response = await fetch(buildApiUrl(path), requestInit)
  } catch {
    throw new ApiError('Unable to connect to backend service.', 0, null)
  }

  const payload = await readPayloadSafe(response)

  if (!response.ok) {
    const message = extractMessage(
      payload,
      fallbackMessage || `Request failed with status ${response.status}`,
    )

    throw new ApiError(message, response.status, payload)
  }

  return payload
}
