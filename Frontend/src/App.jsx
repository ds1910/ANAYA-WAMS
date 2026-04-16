import { useEffect, useMemo, useState } from 'react'
import { AUTH_ROLES, fetchCurrentSession, normalizeAuthRole } from './auth/authClient'
import AdminOrderPage from './pages/admin/AdminOrderPage'
import AdminSupplierProcurementPage from './pages/admin/AdminSupplierProcurementPage'
import AuthPage from './pages/auth/AuthPage'
import DealerOrderPage from './pages/dealer/DealerOrderPage'
import InventoryManagementPage from './pages/inventory/InventoryManagementPage'
import SupplierQuotationPage from './pages/supplier/SupplierQuotationPage'
import SupplierRequestListPage from './pages/supplier/SupplierRequestListPage'

const ROUTES = {
  AUTH: '/auth',
  ADMIN_ORDERS: '/admin/orders',
  ADMIN_INVENTORY: '/admin/inventory',
  ADMIN_PROCUREMENT: '/admin/procurement',
  DEALER_ORDERS: '/dealer/orders',
  SUPPLIER_REQUESTS: '/supplier/requests',
  SUPPLIER_QUOTATIONS: '/supplier/quotation',
}

const SESSION_STATUS = {
  CHECKING: 'checking',
  AUTHENTICATED: 'authenticated',
  ANONYMOUS: 'anonymous',
}

function normalizePathname(rawPathname) {
  const normalized = (rawPathname || '/').toLowerCase().replace(/\/+$/, '') || '/'

  if (
    normalized === '/' ||
    normalized === ROUTES.AUTH ||
    normalized === '/login' ||
    normalized === '/signup' ||
    normalized === '/signin'
  ) {
    return ROUTES.AUTH
  }

  if (normalized === '/admin' || normalized === ROUTES.ADMIN_ORDERS) {
    return ROUTES.ADMIN_ORDERS
  }

  if (normalized === ROUTES.ADMIN_INVENTORY) {
    return ROUTES.ADMIN_INVENTORY
  }

  if (normalized === ROUTES.ADMIN_PROCUREMENT) {
    return ROUTES.ADMIN_PROCUREMENT
  }

  if (
    normalized === '/dealer' ||
    normalized === ROUTES.DEALER_ORDERS ||
    normalized === '/delaer' ||
    normalized === '/delaer/orders'
  ) {
    return ROUTES.DEALER_ORDERS
  }

  if (
    normalized === '/supplier' ||
    normalized === '/supplier/home' ||
    normalized === ROUTES.SUPPLIER_REQUESTS
  ) {
    return ROUTES.SUPPLIER_REQUESTS
  }

  if (normalized === ROUTES.SUPPLIER_QUOTATIONS) {
    return ROUTES.SUPPLIER_QUOTATIONS
  }

  return ROUTES.AUTH
}

function getDefaultPathForRole(role) {
  const normalizedRole = normalizeAuthRole(role)

  if (normalizedRole === AUTH_ROLES.ADMIN) {
    return ROUTES.ADMIN_ORDERS
  }

  if (normalizedRole === AUTH_ROLES.DEALER) {
    return ROUTES.DEALER_ORDERS
  }

  if (normalizedRole === AUTH_ROLES.SUPPLIER) {
    return ROUTES.SUPPLIER_REQUESTS
  }

  return ROUTES.AUTH
}

function canRoleAccessPath(role, targetPath) {
  const normalizedRole = normalizeAuthRole(role)

  if (normalizedRole === AUTH_ROLES.ADMIN) {
    return (
      targetPath === ROUTES.ADMIN_ORDERS ||
      targetPath === ROUTES.ADMIN_INVENTORY ||
      targetPath === ROUTES.ADMIN_PROCUREMENT
    )
  }

  if (normalizedRole === AUTH_ROLES.DEALER) {
    return targetPath === ROUTES.DEALER_ORDERS
  }

  if (normalizedRole === AUTH_ROLES.SUPPLIER) {
    return targetPath === ROUTES.SUPPLIER_REQUESTS || targetPath === ROUTES.SUPPLIER_QUOTATIONS
  }

  return false
}

function resolvePathBySession(pathname, sessionStatus, role) {
  const canonicalPath = normalizePathname(pathname)

  if (sessionStatus === SESSION_STATUS.CHECKING) {
    return canonicalPath
  }

  if (sessionStatus !== SESSION_STATUS.AUTHENTICATED) {
    return ROUTES.AUTH
  }

  if (canonicalPath === ROUTES.AUTH) {
    return getDefaultPathForRole(role)
  }

  if (canRoleAccessPath(role, canonicalPath)) {
    return canonicalPath
  }

  return getDefaultPathForRole(role)
}

function App() {
  const [activePath, setActivePath] = useState(() => normalizePathname(window.location.pathname))
  const [sessionState, setSessionState] = useState({
    status: SESSION_STATUS.CHECKING,
    role: '',
    user: null,
  })

  const syncPath = (targetPath, { replace = false } = {}) => {
    const canonicalPath = normalizePathname(targetPath)

    if (window.location.pathname !== canonicalPath) {
      if (replace) {
        window.history.replaceState({}, '', canonicalPath)
      } else {
        window.history.pushState({}, '', canonicalPath)
      }
    }

    setActivePath(canonicalPath)
  }

  useEffect(() => {
    syncPath(window.location.pathname, { replace: true })

    const handlePopState = () => {
      setActivePath(normalizePathname(window.location.pathname))
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  useEffect(() => {
    let isDisposed = false

    const hydrateSession = async () => {
      const session = await fetchCurrentSession()

      if (isDisposed) {
        return
      }

      if (session.authenticated) {
        setSessionState({
          status: SESSION_STATUS.AUTHENTICATED,
          role: normalizeAuthRole(session.role),
          user: session.user,
        })
        return
      }

      setSessionState({
        status: SESSION_STATUS.ANONYMOUS,
        role: '',
        user: null,
      })
    }

    void hydrateSession()

    return () => {
      isDisposed = true
    }
  }, [])

  const resolvedPath = useMemo(
    () => resolvePathBySession(activePath, sessionState.status, sessionState.role),
    [activePath, sessionState.status, sessionState.role],
  )

  useEffect(() => {
    if (sessionState.status === SESSION_STATUS.CHECKING) {
      return
    }

    if (resolvedPath !== activePath) {
      syncPath(resolvedPath, { replace: true })
    }
  }, [activePath, resolvedPath, sessionState.status])

  useEffect(() => {
    if (sessionState.status !== SESSION_STATUS.AUTHENTICATED) {
      return undefined
    }

    let isDisposed = false

    const verifySession = async () => {
      const session = await fetchCurrentSession()

      if (isDisposed) {
        return
      }

      if (!session.authenticated) {
        setSessionState({
          status: SESSION_STATUS.ANONYMOUS,
          role: '',
          user: null,
        })
        syncPath(ROUTES.AUTH, { replace: true })
        return
      }

      const normalizedRole = normalizeAuthRole(session.role)
      if (normalizedRole && normalizedRole !== sessionState.role) {
        setSessionState({
          status: SESSION_STATUS.AUTHENTICATED,
          role: normalizedRole,
          user: session.user,
        })
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void verifySession()
      }
    }

    const intervalId = window.setInterval(() => {
      void verifySession()
    }, 120000)

    window.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      isDisposed = true
      window.clearInterval(intervalId)
      window.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [sessionState.status, sessionState.role])

  const navigateTo = (targetPath, options = {}) => {
    syncPath(targetPath, options)
  }

  const handleAuthenticate = ({ role, user, destination }) => {
    const normalizedRole = normalizeAuthRole(role)
    const roleFromUser = normalizeAuthRole(user?.role || user?.modelRole)
    const finalRole = normalizedRole || roleFromUser

    if (!finalRole) {
      setSessionState({
        status: SESSION_STATUS.ANONYMOUS,
        role: '',
        user: null,
      })
      navigateTo(ROUTES.AUTH, { replace: true })
      return
    }

    const requestedPath = normalizePathname(destination || '')
    const safeDestination = canRoleAccessPath(finalRole, requestedPath)
      ? requestedPath
      : getDefaultPathForRole(finalRole)

    setSessionState({
      status: SESSION_STATUS.AUTHENTICATED,
      role: finalRole,
      user: user || null,
    })

    navigateTo(safeDestination, { replace: true })
  }

  const handleSessionExpired = () => {
    setSessionState({
      status: SESSION_STATUS.ANONYMOUS,
      role: '',
      user: null,
    })

    navigateTo(ROUTES.AUTH, { replace: true })
  }

  if (sessionState.status === SESSION_STATUS.CHECKING) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Inter, Segoe UI, sans-serif',
          color: '#1f2f43',
          background:
            'radial-gradient(circle at 8% 8%, rgba(140,194,254,0.2) 0, transparent 26%), linear-gradient(180deg, #f8f9fa, #eef2f7)',
        }}
      >
        Verifying active session...
      </div>
    )
  }

  if (resolvedPath === ROUTES.ADMIN_INVENTORY) {
    return (
      <InventoryManagementPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
        onBackToOrders={() => navigateTo(ROUTES.ADMIN_ORDERS)}
      />
    )
  }

  if (resolvedPath === ROUTES.ADMIN_PROCUREMENT) {
    return (
      <AdminSupplierProcurementPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
        onBackToOrders={() => navigateTo(ROUTES.ADMIN_ORDERS)}
        onOpenInventoryPage={() => navigateTo(ROUTES.ADMIN_INVENTORY)}
      />
    )
  }

  if (resolvedPath === ROUTES.DEALER_ORDERS) {
    return (
      <DealerOrderPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
      />
    )
  }

  if (resolvedPath === ROUTES.SUPPLIER_REQUESTS) {
    return (
      <SupplierRequestListPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
        onOpenQuotationPage={() => navigateTo(ROUTES.SUPPLIER_QUOTATIONS)}
      />
    )
  }

  if (resolvedPath === ROUTES.SUPPLIER_QUOTATIONS) {
    return (
      <SupplierQuotationPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
        onOpenRequestsPage={() => navigateTo(ROUTES.SUPPLIER_REQUESTS)}
      />
    )
  }

  if (resolvedPath === ROUTES.AUTH) {
    return <AuthPage onAuthenticate={handleAuthenticate} />
  }

  if (resolvedPath === ROUTES.ADMIN_ORDERS) {
    return (
      <AdminOrderPage
        currentUser={sessionState.user}
        onSessionExpired={handleSessionExpired}
        onOpenInventoryPage={() => navigateTo(ROUTES.ADMIN_INVENTORY)}
        onOpenProcurementPage={() => navigateTo(ROUTES.ADMIN_PROCUREMENT)}
      />
    )
  }

  return (
    <AuthPage onAuthenticate={handleAuthenticate} />
  )
}

export default App
