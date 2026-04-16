import { useMemo, useState } from 'react'
import {
  AUTH_ROLES,
  loginWithBackend,
  normalizeAuthRole,
  signupWithBackend,
} from '../../auth/authClient'
import './AuthPage.css'

const MODES = {
  LOGIN: 'Login',
  SIGNUP: 'Signup',
}

const ROLES = {
  ADMIN: 'Admin',
  DEALER: 'Dealer',
  SUPPLIER: 'Supplier',
}

const FORM_CONFIG = {
  [MODES.LOGIN]: {
    [ROLES.ADMIN]: [
      {
        fields: [
          {
            name: 'adminEmail',
            label: 'Email Address',
            type: 'email',
            placeholder: 'admin@anaya.in',
            required: true,
            autoComplete: 'email',
          },
        ],
      },
      {
        fields: [
          {
            name: 'loginPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'current-password',
          },
        ],
      },
    ],
    [ROLES.DEALER]: [
      {
        fields: [
          {
            name: 'dealerIdentifier',
            label: 'Dealer Code or Email',
            type: 'text',
            placeholder: 'DLR-MH-4582 or dealer@company.in',
            required: true,
            autoComplete: 'username',
          },
        ],
      },
      {
        fields: [
          {
            name: 'loginPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'current-password',
          },
        ],
      },
    ],
    [ROLES.SUPPLIER]: [
      {
        fields: [
          {
            name: 'supplierIdentifier',
            label: 'Supplier Code or Email',
            type: 'text',
            placeholder: 'SUP-IND-1203 or supplier@vendor.in',
            required: true,
            autoComplete: 'username',
          },
        ],
      },
      {
        fields: [
          {
            name: 'loginPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'current-password',
          },
        ],
      },
    ],
  },
  [MODES.SIGNUP]: {
    [ROLES.ADMIN]: [
      {
        fields: [
          {
            name: 'fullName',
            label: 'Full Name',
            type: 'text',
            placeholder: 'Aarav Sharma',
            required: true,
            autoComplete: 'name',
          },
        ],
      },
      {
        fields: [
          {
            name: 'adminSignupEmail',
            label: 'Email Address',
            type: 'email',
            placeholder: 'aarav.sharma@anaya.in',
            required: true,
            autoComplete: 'email',
          },
        ],
      },
      {
        fields: [
          {
            name: 'signupPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'new-password',
          },
        ],
      },
      {
        fields: [
          {
            name: 'phoneNumber',
            label: 'Phone Number (Optional)',
            type: 'tel',
            placeholder: '+91 98765 43210',
            required: false,
            autoComplete: 'tel',
          },
        ],
      },
    ],
    [ROLES.DEALER]: [
      {
        columns: 2,
        fields: [
          {
            name: 'dealerName',
            label: 'Dealer Name',
            type: 'text',
            placeholder: 'Sharma Auto Hub',
            required: true,
            autoComplete: 'organization',
          },
          {
            name: 'dealerCode',
            label: 'Dealer Code',
            type: 'text',
            placeholder: 'DLR-MH-9982',
            required: true,
            autoComplete: 'off',
          },
        ],
      },
      {
        fields: [
          {
            name: 'dealerEmail',
            label: 'Email (Optional)',
            type: 'email',
            placeholder: 'contact@dealer.in',
            required: false,
            autoComplete: 'email',
          },
        ],
      },
      {
        fields: [
          {
            name: 'signupPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'new-password',
          },
        ],
      },
      {
        withDivider: true,
        fields: [
          {
            name: 'addressLine1',
            label: 'Address Line 1',
            type: 'text',
            placeholder: '22 MG Road, Andheri East',
            required: true,
            autoComplete: 'street-address',
          },
        ],
      },
      {
        columns: 2,
        fields: [
          {
            name: 'city',
            label: 'City',
            type: 'text',
            placeholder: 'Mumbai',
            required: true,
            autoComplete: 'address-level2',
          },
          {
            name: 'state',
            label: 'State',
            type: 'text',
            placeholder: 'Maharashtra',
            required: true,
            autoComplete: 'address-level1',
          },
        ],
      },
      {
        fields: [
          {
            name: 'pincode',
            label: 'Pincode',
            type: 'text',
            placeholder: '400001',
            required: true,
            autoComplete: 'postal-code',
          },
        ],
      },
    ],
    [ROLES.SUPPLIER]: [
      {
        columns: 2,
        fields: [
          {
            name: 'supplierName',
            label: 'Supplier Name',
            type: 'text',
            placeholder: 'Apex Components Pvt Ltd',
            required: true,
            autoComplete: 'organization',
          },
          {
            name: 'supplierCode',
            label: 'Supplier Code',
            type: 'text',
            placeholder: 'SUP-IND-1203',
            required: true,
            autoComplete: 'off',
          },
        ],
      },
      {
        fields: [
          {
            name: 'supplierEmail',
            label: 'Email (Optional)',
            type: 'email',
            placeholder: 'ops@apexcomponents.in',
            required: false,
            autoComplete: 'email',
          },
        ],
      },
      {
        fields: [
          {
            name: 'supplierPhone',
            label: 'Phone (Optional)',
            type: 'tel',
            placeholder: '+91 90000 12345',
            required: false,
            autoComplete: 'tel',
          },
        ],
      },
      {
        fields: [
          {
            name: 'signupPassword',
            label: 'Password',
            type: 'password',
            placeholder: '••••••••',
            required: true,
            autoComplete: 'new-password',
          },
        ],
      },
    ],
  },
}

function getInputId(mode, role, name) {
  return `${mode.toLowerCase()}-${role.toLowerCase()}-${name}`
}

function getSubmitLabel(mode, role) {
  if (mode === MODES.LOGIN) {
    return `Sign In as ${role}`
  }

  return `Create ${role} Account`
}

function getApiRole(role) {
  if (role === ROLES.ADMIN) {
    return AUTH_ROLES.ADMIN
  }

  if (role === ROLES.SUPPLIER) {
    return AUTH_ROLES.SUPPLIER
  }

  return AUTH_ROLES.DEALER
}

function normalizeOptionalValue(value) {
  const normalized = String(value || '').trim()
  return normalized || ''
}

function buildDealerAddressPayload(formValues) {
  const line1 = normalizeOptionalValue(formValues.addressLine1)
  const city = normalizeOptionalValue(formValues.city)
  const state = normalizeOptionalValue(formValues.state)
  const pincode = normalizeOptionalValue(formValues.pincode)

  if (!line1 && !city && !state && !pincode) {
    return null
  }

  const address = {
    line1,
    city,
    state,
    pincode,
  }

  return address
}

function buildAuthPayload(mode, role, formValues) {
  const apiRole = getApiRole(role)
  const password = String(
    mode === MODES.LOGIN ? formValues.loginPassword || '' : formValues.signupPassword || '',
  ).trim()

  if (mode === MODES.LOGIN) {
    if (apiRole === AUTH_ROLES.ADMIN) {
      return {
        role: apiRole,
        email: String(formValues.adminEmail || '').trim().toLowerCase(),
        password,
      }
    }

    if (apiRole === AUTH_ROLES.SUPPLIER) {
      const identifier = String(formValues.supplierIdentifier || '').trim()
      const supplierLoginPayload = {
        role: apiRole,
        password,
      }

      if (identifier.includes('@')) {
        supplierLoginPayload.email = identifier.toLowerCase()
      } else {
        supplierLoginPayload.supplierCode = identifier.toUpperCase()
      }

      return supplierLoginPayload
    }

    const identifier = String(formValues.dealerIdentifier || '').trim()
    const dealerLoginPayload = {
      role: apiRole,
      password,
    }

    if (identifier.includes('@')) {
      dealerLoginPayload.email = identifier.toLowerCase()
    } else {
      dealerLoginPayload.dealerCode = identifier.toUpperCase()
    }

    return dealerLoginPayload
  }

  if (apiRole === AUTH_ROLES.ADMIN) {
    const adminPhone = normalizeOptionalValue(formValues.phoneNumber)

    return {
      role: apiRole,
      fullName: String(formValues.fullName || '').trim(),
      email: String(formValues.adminSignupEmail || '').trim().toLowerCase(),
      ...(adminPhone ? { phone: adminPhone } : {}),
      password,
    }
  }

  if (apiRole === AUTH_ROLES.SUPPLIER) {
    const supplierEmail = normalizeOptionalValue(formValues.supplierEmail).toLowerCase()
    const supplierPhone = normalizeOptionalValue(formValues.supplierPhone)

    return {
      role: apiRole,
      name: String(formValues.supplierName || '').trim(),
      supplierCode: String(formValues.supplierCode || '').trim().toUpperCase(),
      ...(supplierEmail ? { email: supplierEmail } : {}),
      ...(supplierPhone ? { phone: supplierPhone } : {}),
      password,
    }
  }

  const dealerEmail = normalizeOptionalValue(formValues.dealerEmail).toLowerCase()
  const dealerAddress = buildDealerAddressPayload(formValues)

  return {
    role: apiRole,
    name: String(formValues.dealerName || '').trim(),
    dealerCode: String(formValues.dealerCode || '').trim().toUpperCase(),
    ...(dealerEmail ? { email: dealerEmail } : {}),
    ...(dealerAddress ? { address: dealerAddress } : {}),
    password,
  }
}

function AuthPage({ onAuthenticate }) {
  const [mode, setMode] = useState(MODES.LOGIN)
  const [role, setRole] = useState(ROLES.ADMIN)
  const [isLoading, setIsLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [formValues, setFormValues] = useState({})
  const [visiblePasswords, setVisiblePasswords] = useState({})

  const activeRows = useMemo(() => FORM_CONFIG[mode][role], [mode, role])
  const submitLabel = useMemo(() => getSubmitLabel(mode, role), [mode, role])

  const updateMode = (nextMode) => {
    if (isLoading || mode === nextMode) {
      return
    }

    setMode(nextMode)
    setFeedback(null)
    setVisiblePasswords({})
  }

  const updateRole = (nextRole) => {
    if (isLoading || role === nextRole) {
      return
    }

    setRole(nextRole)
    setFeedback(null)
    setVisiblePasswords({})
  }

  const togglePasswordVisibility = (inputId) => {
    setVisiblePasswords((previous) => ({
      ...previous,
      [inputId]: !previous[inputId],
    }))
  }

  const handleInputChange = (event) => {
    const { name, value } = event.target

    setFormValues((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const getMissingRequiredFields = () => {
    const requiredFieldNames = activeRows
      .flatMap((row) => row.fields)
      .filter((field) => field.required)
      .map((field) => field.name)

    return requiredFieldNames.filter((fieldName) => !String(formValues[fieldName] || '').trim())
  }

  const completeAuthentication = (resolvedRole, user) => {
    const normalizedRole = normalizeAuthRole(resolvedRole) || getApiRole(role)
    const destination =
      normalizedRole === AUTH_ROLES.ADMIN
        ? '/admin/orders'
        : normalizedRole === AUTH_ROLES.SUPPLIER
          ? '/supplier/requests'
          : '/dealer/orders'

    if (typeof onAuthenticate === 'function') {
      onAuthenticate({
        role: normalizedRole,
        user,
        destination,
      })
      return
    }

    if (window.location.pathname !== destination) {
      window.history.pushState({}, '', destination)
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    const missingFields = getMissingRequiredFields()
    if (missingFields.length > 0) {
      setFeedback({
        tone: 'error',
        message: 'Please complete all required fields before continuing.',
      })
      return
    }

    setFeedback(null)
    setIsLoading(true)

    const requestPayload = buildAuthPayload(mode, role, formValues)
    const result =
      mode === MODES.LOGIN
        ? await loginWithBackend(requestPayload)
        : await signupWithBackend(requestPayload)

    if (!result.ok) {
      setIsLoading(false)
      setFeedback({
        tone: 'error',
        message: result.message || `${mode} failed. Please try again.`,
      })
      return
    }

    const authenticatedRole = normalizeAuthRole(result.role) || getApiRole(role)
    const roleLabel =
      authenticatedRole === AUTH_ROLES.ADMIN
        ? ROLES.ADMIN
        : authenticatedRole === AUTH_ROLES.SUPPLIER
          ? ROLES.SUPPLIER
          : ROLES.DEALER

    setIsLoading(false)
    setFeedback({
      tone: 'success',
      message: `${mode} successful. Redirecting to ${roleLabel} dashboard...`,
    })

    completeAuthentication(authenticatedRole, result.user)
  }

  return (
    <div className="auth-page">
      <main className="auth-main">
        <section className="auth-hero-panel">
          <div className="auth-hero-decor" aria-hidden="true">
            <div className="auth-ring auth-ring-large" />
            <div className="auth-ring auth-ring-small" />
          </div>

          <div className="auth-brand-block">
            <span className="auth-brand-name">ANAYA</span>
            <div className="auth-brand-accent" />
          </div>

          <div className="auth-hero-copy">
            <h1>
              Elevating <br />
              <span>Operations.</span>
            </h1>
            <p>
              Welcome to the ANAYA WAMS Dealer Portal. A sophisticated environment
              designed for architectural precision in inventory management and dealer
              fulfillment.
            </p>

            <div className="auth-kpi-grid">
              <div>
                <strong>12.4k</strong>
                <span>Global Shipments</span>
              </div>
              <div>
                <strong>99.9%</strong>
                <span>System Uptime</span>
              </div>
            </div>
          </div>

          <p className="auth-copyright">© 2024 ANAYA WAMS Technology Group</p>
        </section>

        <section className="auth-form-panel">
          <div className="auth-form-wrap">
            <header className="auth-form-header">
              <h2>{mode === MODES.LOGIN ? 'Welcome Back' : 'Create Access'}</h2>
              <p>
                {mode === MODES.LOGIN
                  ? 'Please enter your credentials to access the portal.'
                  : 'Set up your account details to join the ANAYA portal.'}
              </p>
            </header>

            <div className="auth-shell">
              <div className="auth-mode-tabs">
                <button
                  type="button"
                  className={`auth-mode-button ${mode === MODES.LOGIN ? 'is-active' : ''}`}
                  onClick={() => updateMode(MODES.LOGIN)}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`auth-mode-button ${mode === MODES.SIGNUP ? 'is-active' : ''}`}
                  onClick={() => updateMode(MODES.SIGNUP)}
                >
                  Signup
                </button>
              </div>

              <div className="auth-canvas">
                <div className="auth-role-group">
                  <label className="auth-role-label">Account Type</label>
                  <div className="auth-role-options">
                    <button
                      type="button"
                      className={`auth-role-button ${role === ROLES.ADMIN ? 'is-active' : ''}`}
                      onClick={() => updateRole(ROLES.ADMIN)}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        admin_panel_settings
                      </span>
                      Admin
                    </button>
                    <button
                      type="button"
                      className={`auth-role-button ${role === ROLES.DEALER ? 'is-active' : ''}`}
                      onClick={() => updateRole(ROLES.DEALER)}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        storefront
                      </span>
                      Dealer
                    </button>
                      <button
                        type="button"
                        className={`auth-role-button ${role === ROLES.SUPPLIER ? 'is-active' : ''}`}
                        onClick={() => updateRole(ROLES.SUPPLIER)}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          local_shipping
                        </span>
                        Supplier
                      </button>
                  </div>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                  <div className="auth-dynamic-fields custom-scrollbar">
                    {activeRows.map((row, rowIndex) => {
                      const rowClasses = [
                        'auth-row',
                        row.columns === 2 ? 'is-two-columns' : 'is-single-column',
                        row.withDivider ? 'has-divider' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')

                      return (
                        <div
                          className={rowClasses}
                          key={`${mode}-${role}-row-${rowIndex}`}
                          style={{ '--row-index': rowIndex }}
                        >
                          {row.fields.map((field) => {
                            const inputId = getInputId(mode, role, field.name)
                            const isPasswordField = field.type === 'password'
                            const isPasswordVisible = Boolean(visiblePasswords[inputId])

                            return (
                              <div className="auth-field" key={field.name}>
                                <div className="auth-label-row">
                                  <label htmlFor={inputId}>{field.label}</label>
                                </div>
                                <div className="auth-input-wrap">
                                  <input
                                    id={inputId}
                                    name={field.name}
                                    type={
                                      isPasswordField
                                        ? isPasswordVisible
                                          ? 'text'
                                          : 'password'
                                        : field.type
                                    }
                                    className={isPasswordField ? 'is-password' : ''}
                                    placeholder={field.placeholder}
                                    required={field.required}
                                    autoComplete={field.autoComplete}
                                    value={formValues[field.name] || ''}
                                    onChange={handleInputChange}
                                  />
                                  {isPasswordField ? (
                                    <button
                                      type="button"
                                      className="auth-password-toggle"
                                      onClick={() => togglePasswordVisibility(inputId)}
                                      aria-pressed={isPasswordVisible}
                                      aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                                    >
                                      <span className="material-symbols-outlined" aria-hidden="true">
                                        {isPasswordVisible ? 'visibility_off' : 'visibility'}
                                      </span>
                                      <span>{isPasswordVisible ? 'Hide' : 'Show'}</span>
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>

                  {feedback ? (
                    <div
                      className={`auth-feedback ${
                        feedback.tone === 'success' ? 'is-success' : 'is-error'
                      }`}
                      role="status"
                    >
                      {feedback.message}
                    </div>
                  ) : null}

                  <button className="auth-submit" type="submit" disabled={isLoading}>
                    <span className={`auth-submit-text ${isLoading ? 'is-hidden' : ''}`}>
                      {submitLabel}
                    </span>
                    <span
                      className={`auth-loading-spinner ${isLoading ? 'is-visible' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="auth-mobile-brand">ANAYA</div>
        </section>
      </main>
    </div>
  )
}

export default AuthPage