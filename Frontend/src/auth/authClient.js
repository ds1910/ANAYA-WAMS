const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

const ENDPOINTS = {
  login: `${API_BASE_URL}/auth/login`,
  signup: `${API_BASE_URL}/auth/signup`,
  me: `${API_BASE_URL}/auth/me`,
}

export const AUTH_ROLES = {
  ADMIN: 'admin',
  DEALER: 'dealer',
  SUPPLIER: 'supplier',
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

async function readPayloadSafe(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function normalizeRole(rawRole) {
  const normalized = String(rawRole || '').trim().toLowerCase()

  if (normalized === AUTH_ROLES.ADMIN) {
    return AUTH_ROLES.ADMIN
  }

  if (normalized === AUTH_ROLES.DEALER) {
    return AUTH_ROLES.DEALER
  }

  if (normalized === AUTH_ROLES.SUPPLIER) {
    return AUTH_ROLES.SUPPLIER
  }

  return ''
}

function extractRole(payload) {
  if (!isObject(payload)) {
    return ''
  }

  const candidates = [
    payload.role,
    payload.user?.role,
    payload.data?.role,
    payload.data?.user?.role,
    payload.account?.role,
  ]

  for (const candidate of candidates) {
    const role = normalizeRole(candidate)
    if (role) {
      return role
    }
  }

  return ''
}

function extractUser(payload) {
  if (!isObject(payload)) {
    return null
  }

  if (isObject(payload.user)) {
    return payload.user
  }

  if (isObject(payload.data?.user)) {
    return payload.data.user
  }

  if (isObject(payload.data)) {
    return payload.data
  }

  return null
}

function extractMessage(payload, fallbackMessage) {
  if (isObject(payload) && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message
  }

  if (isObject(payload) && typeof payload.error === 'string' && payload.error.trim()) {
    return payload.error
  }

  return fallbackMessage
}

async function postAuth(endpoint, body, fallbackFailureMessage) {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    const payload = await readPayloadSafe(response)

    return {
      ok: response.ok,
      status: response.status,
      payload,
      message: extractMessage(payload, fallbackFailureMessage),
      role: extractRole(payload) || normalizeRole(body?.role),
      user: extractUser(payload),
    }
  } catch {
    return {
      ok: false,
      status: 0,
      payload: null,
      message:
        'Unable to connect to backend authentication service. Ensure backend is running and CORS/proxy configuration is correct.',
      role: '',
      user: null,
    }
  }
}

export function normalizeAuthRole(rawRole) {
  return normalizeRole(rawRole)
}

export async function loginWithBackend(body) {
  return postAuth(ENDPOINTS.login, body, 'Login failed. Please verify your credentials.')
}

export async function signupWithBackend(body) {
  return postAuth(ENDPOINTS.signup, body, 'Signup failed. Please verify your details.')
}

export async function fetchCurrentSession() {
  try {
    const response = await fetch(ENDPOINTS.me, {
      method: 'GET',
      credentials: 'include',
    })

    if (response.status === 401 || response.status === 403) {
      return {
        authenticated: false,
        role: '',
        user: null,
        message: 'Authentication required',
      }
    }

    const payload = await readPayloadSafe(response)

    if (!response.ok) {
      return {
        authenticated: false,
        role: '',
        user: null,
        message: extractMessage(payload, 'Could not validate active session.'),
      }
    }

    const role = extractRole(payload)
    if (!role) {
      return {
        authenticated: false,
        role: '',
        user: null,
        message: 'Session is active but role is missing from response.',
      }
    }

    return {
      authenticated: true,
      role,
      user: extractUser(payload),
      message: '',
    }
  } catch {
    return {
      authenticated: false,
      role: '',
      user: null,
      message: 'Unable to reach backend session endpoint.',
    }
  }
}