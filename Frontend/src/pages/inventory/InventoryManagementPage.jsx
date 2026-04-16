import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, apiRequest } from '../../auth/apiClient'
import './InventoryManagementPage.css'

const TOP_NAV_ITEMS = ['Orders', 'Inventory']

const EMPTY_PRODUCT_FORM = {
  name: '',
  sku: '',
  description: '',
  brand: '',
  variant: '',
  segment: '',
  fuelType: '',
  transmission: '',
  engine: '',
  power: '',
  mileage: '',
  seating: '',
  warehouse: '',
  launchTag: 'LIVE',
  leadTimeDays: '14',
  demandIndex: '0',
  imageUrl: '',
  unitPrice: '',
  stockQty: '0',
  unit: 'pcs',
  materialRequirements: [],
  isActive: true,
}

const EMPTY_PRODUCT_REQUIREMENT = {
  rawMaterialId: '',
  rawMaterialLabel: '',
  requiredQty: '',
  unit: '',
}

const EMPTY_RAW_MATERIAL_FORM = {
  name: '',
  materialCode: '',
  description: '',
  unitCost: '',
  availableQty: '0',
  unit: 'kg',
  supplierId: '',
  isActive: true,
}

const PRODUCT_IMAGE_PLACEHOLDER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="100%" height="100%" fill="%23e8edf3"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%23576579" font-family="Arial" font-size="18">No%20Image</text></svg>'

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

function formatCurrency(value) {
  return CURRENCY_FORMATTER.format(Number(value || 0))
}

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeProductRequirement(requirement, index) {
  const rawMaterialPayload = requirement?.rawMaterial
  const rawMaterialId =
    typeof rawMaterialPayload === 'string'
      ? rawMaterialPayload
      : rawMaterialPayload?._id || rawMaterialPayload?.id || ''

  const rawMaterialCode =
    normalizeText(rawMaterialPayload?.materialCode || requirement?.rawMaterialCode).toUpperCase() ||
    `RM-${index + 1}`
  const rawMaterialName = normalizeText(rawMaterialPayload?.name || requirement?.rawMaterialName)
  const requiredQty = Number(requirement?.requiredQty)

  return {
    rawMaterialId: normalizeText(rawMaterialId),
    rawMaterialCode,
    rawMaterialName: rawMaterialName || 'Unknown Material',
    rawMaterialLabel: rawMaterialName ? `${rawMaterialName} (${rawMaterialCode})` : rawMaterialCode,
    requiredQty: Number.isFinite(requiredQty) ? requiredQty : 0,
    unit: normalizeText(requirement?.unit || rawMaterialPayload?.unit) || 'kg',
  }
}

function normalizeProduct(product, index) {
  const seating = Number(product?.seating)
  const leadTimeDays = Number(product?.leadTimeDays)
  const demandIndex = Number(product?.demandIndex)
  const materialRequirements = Array.isArray(product?.materialRequirements)
    ? product.materialRequirements
        .map((requirement, requirementIndex) =>
          normalizeProductRequirement(requirement, requirementIndex),
        )
        .filter((requirement) => requirement.rawMaterialId && requirement.requiredQty > 0)
    : []

  return {
    id: product?._id || product?.id || `product-${index}`,
    name: normalizeText(product?.name) || 'Unnamed product',
    sku: normalizeText(product?.sku).toUpperCase() || `SKU-${index + 1}`,
    description: normalizeText(product?.description),
    brand: normalizeText(product?.brand),
    variant: normalizeText(product?.variant),
    segment: normalizeText(product?.segment),
    fuelType: normalizeText(product?.fuelType),
    transmission: normalizeText(product?.transmission),
    engine: normalizeText(product?.engine),
    power: normalizeText(product?.power),
    mileage: normalizeText(product?.mileage),
    seating: Number.isFinite(seating) ? seating : 0,
    warehouse: normalizeText(product?.warehouse),
    launchTag: normalizeText(product?.launchTag).toUpperCase() || 'LIVE',
    leadTimeDays: Number.isFinite(leadTimeDays) ? leadTimeDays : 14,
    demandIndex: Number.isFinite(demandIndex) ? demandIndex : 0,
    imageUrl: normalizeText(product?.imageUrl),
    unitPrice: Number(product?.unitPrice ?? 0),
    stockQty: Number(product?.stockQty ?? 0),
    unit: normalizeText(product?.unit) || 'pcs',
    materialRequirements,
    isActive: product?.isActive !== false,
  }
}

function normalizeSupplier(supplier, index) {
  return {
    id: supplier?._id || supplier?.id || `supplier-${index}`,
    name:
      normalizeText(supplier?.name) ||
      normalizeText(supplier?.companyName) ||
      normalizeText(supplier?.email) ||
      `Supplier ${index + 1}`,
  }
}

function normalizeRawMaterial(material, index, suppliersById = new Map()) {
  const supplierPayload = material?.supplier
  const supplierId =
    typeof supplierPayload === 'string'
      ? supplierPayload
      : supplierPayload?._id || supplierPayload?.id || ''

  const supplierNameFromPayload =
    typeof supplierPayload === 'object' && supplierPayload
      ? normalizeText(supplierPayload.name || supplierPayload.companyName || supplierPayload.email)
      : ''

  const supplierName =
    supplierNameFromPayload || (supplierId ? normalizeText(suppliersById.get(supplierId)) : '') || 'Unassigned'

  return {
    id: material?._id || material?.id || `raw-${index}`,
    name: normalizeText(material?.name) || 'Unnamed material',
    materialCode: normalizeText(material?.materialCode).toUpperCase() || 'N/A',
    description: normalizeText(material?.description),
    unitCost: Number(material?.unitCost ?? 0),
    availableQty: Number(material?.availableQty ?? 0),
    unit: normalizeText(material?.unit) || 'kg',
    supplierId,
    supplierName,
    isActive: material?.isActive !== false,
  }
}

function parseOptionalInteger(rawValue) {
  const normalized = normalizeText(rawValue)
  if (!normalized) {
    return null
  }

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return Number.NaN
  }

  return parsed
}

function buildProductPayload(form) {
  const seating = parseOptionalInteger(form.seating)
  const leadTimeDays = parseOptionalInteger(form.leadTimeDays)
  const demandIndex = parseOptionalInteger(form.demandIndex)

  const payload = {
    name: normalizeText(form.name),
    sku: normalizeText(form.sku).toUpperCase(),
    description: normalizeText(form.description),
    brand: normalizeText(form.brand),
    variant: normalizeText(form.variant),
    segment: normalizeText(form.segment),
    fuelType: normalizeText(form.fuelType),
    transmission: normalizeText(form.transmission),
    engine: normalizeText(form.engine),
    power: normalizeText(form.power),
    mileage: normalizeText(form.mileage),
    warehouse: normalizeText(form.warehouse),
    launchTag: normalizeText(form.launchTag).toUpperCase(),
    leadTimeDays: leadTimeDays === null ? 14 : leadTimeDays,
    demandIndex: demandIndex === null ? 0 : demandIndex,
    imageUrl: normalizeText(form.imageUrl),
    unitPrice: Number(form.unitPrice),
    stockQty: Number(form.stockQty),
    unit: normalizeText(form.unit) || 'pcs',
    materialRequirements: Array.isArray(form.materialRequirements)
      ? form.materialRequirements
          .map((requirement) => ({
            rawMaterial: normalizeText(requirement?.rawMaterialId),
            requiredQty: Number(requirement?.requiredQty),
            unit: normalizeText(requirement?.unit),
          }))
          .filter((requirement) => requirement.rawMaterial && Number.isFinite(requirement.requiredQty))
      : [],
    isActive: Boolean(form.isActive),
  }

  if (seating !== null) {
    payload.seating = seating
  }

  return payload
}

function validatePayload(payload) {
  if (!payload.name || !payload.sku) {
    return 'Product name and SKU are required.'
  }

  if (!Number.isFinite(payload.unitPrice) || payload.unitPrice < 0) {
    return 'Unit price must be a non-negative number.'
  }

  if (!Number.isFinite(payload.stockQty) || payload.stockQty < 0) {
    return 'Stock quantity must be a non-negative number.'
  }

  if (!Number.isInteger(payload.leadTimeDays) || payload.leadTimeDays < 0) {
    return 'Lead time must be a non-negative whole number.'
  }

  if (
    !Number.isInteger(payload.demandIndex) ||
    payload.demandIndex < 0 ||
    payload.demandIndex > 100
  ) {
    return 'Demand index must be a whole number between 0 and 100.'
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'seating')) {
    if (!Number.isInteger(payload.seating) || payload.seating < 1 || payload.seating > 12) {
      return 'Seating must be a whole number between 1 and 12.'
    }
  }

  if (Array.isArray(payload.materialRequirements)) {
    const seenMaterialIds = new Set()

    for (const requirement of payload.materialRequirements) {
      if (!requirement.rawMaterial) {
        return 'Each raw material requirement row must have a selected raw material.'
      }

      if (!Number.isFinite(requirement.requiredQty) || requirement.requiredQty <= 0) {
        return 'Required quantity for each mapped raw material must be greater than zero.'
      }

      if (seenMaterialIds.has(requirement.rawMaterial)) {
        return 'The same raw material cannot be added multiple times for one product.'
      }

      seenMaterialIds.add(requirement.rawMaterial)
    }
  }

  return ''
}

function mapProductToForm(product) {
  const mappedRequirements = Array.isArray(product.materialRequirements)
    ? product.materialRequirements.map((requirement) => ({
        rawMaterialId: requirement.rawMaterialId,
        rawMaterialLabel: requirement.rawMaterialLabel,
        requiredQty: String(requirement.requiredQty),
        unit: requirement.unit,
      }))
    : []

  return {
    name: product.name,
    sku: product.sku,
    description: product.description,
    brand: product.brand,
    variant: product.variant,
    segment: product.segment,
    fuelType: product.fuelType,
    transmission: product.transmission,
    engine: product.engine,
    power: product.power,
    mileage: product.mileage,
    seating: product.seating > 0 ? String(product.seating) : '',
    warehouse: product.warehouse,
    launchTag: product.launchTag,
    leadTimeDays: String(product.leadTimeDays),
    demandIndex: String(product.demandIndex),
    imageUrl: product.imageUrl,
    unitPrice: String(product.unitPrice),
    stockQty: String(product.stockQty),
    unit: product.unit,
    materialRequirements: mappedRequirements,
    isActive: product.isActive,
  }
}

function buildRawMaterialPayload(form) {
  const payload = {
    name: normalizeText(form.name),
    materialCode: normalizeText(form.materialCode).toUpperCase(),
    description: normalizeText(form.description),
    unitCost: Number(form.unitCost),
    availableQty: Number(form.availableQty),
    unit: normalizeText(form.unit) || 'kg',
    isActive: Boolean(form.isActive),
  }

  const supplierId = normalizeText(form.supplierId)
  if (supplierId) {
    payload.supplier = supplierId
  }

  return payload
}

function validateRawMaterialPayload(payload) {
  if (!payload.name || !payload.materialCode) {
    return 'Raw material name and code are required.'
  }

  if (!Number.isFinite(payload.unitCost) || payload.unitCost < 0) {
    return 'Unit cost must be a non-negative number.'
  }

  if (!Number.isFinite(payload.availableQty) || payload.availableQty < 0) {
    return 'Available quantity must be a non-negative number.'
  }

  return ''
}

function mapRawMaterialToForm(material) {
  return {
    name: material.name,
    materialCode: material.materialCode,
    description: material.description,
    unitCost: String(material.unitCost),
    availableQty: String(material.availableQty),
    unit: material.unit,
    supplierId: material.supplierId || '',
    isActive: material.isActive,
  }
}

function InventoryManagementPage({ onBackToOrders, onSessionExpired }) {
  const productFormSectionRef = useRef(null)
  const rawMaterialSectionRef = useRef(null)

  const [activeTopNav, setActiveTopNav] = useState('Inventory')
  const [products, setProducts] = useState([])
  const [rawMaterials, setRawMaterials] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [productSearchTerm, setProductSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM)
  const [rawMaterialForm, setRawMaterialForm] = useState(EMPTY_RAW_MATERIAL_FORM)
  const [editingProductId, setEditingProductId] = useState('')
  const [editingRawMaterialId, setEditingRawMaterialId] = useState('')

  const isProductEditMode = Boolean(editingProductId)
  const isRawMaterialEditMode = Boolean(editingRawMaterialId)

  const inventoryMetrics = useMemo(() => {
    const lowStockProducts = products.filter((item) => item.stockQty <= 5).length
    const lowStockRawMaterials = rawMaterials.filter((item) => item.availableQty <= 25).length
    const totalUnits = products.reduce((sum, item) => sum + item.stockQty, 0)
    const totalInventoryValue = products.reduce(
      (sum, item) => sum + item.stockQty * item.unitPrice,
      0,
    )

    return {
      productCount: products.length,
      rawMaterialCount: rawMaterials.length,
      lowStockProducts,
      lowStockRawMaterials,
      totalUnits,
      totalInventoryValue,
    }
  }, [products, rawMaterials])

  const totalLowStockAlerts =
    inventoryMetrics.lowStockProducts + inventoryMetrics.lowStockRawMaterials

  const activeSkuCount = useMemo(
    () => products.filter((product) => product.isActive).length,
    [products],
  )

  const segmentCount = useMemo(() => {
    const uniqueSegments = new Set(
      products
        .map((product) => normalizeText(product.segment || 'General'))
        .filter(Boolean),
    )

    return uniqueSegments.size
  }, [products])

  const inventoryHealthClass =
    totalLowStockAlerts > 0
      ? 'inventory-health-pill inventory-health-pill-alert'
      : 'inventory-health-pill inventory-health-pill-safe'

  const inventoryHealthLabel =
    totalLowStockAlerts > 0
      ? `${totalLowStockAlerts} low-stock alerts need attention`
      : 'Stock coverage is healthy across products and materials'

  const inventoryKpiCards = useMemo(() => {
    const lowAlertLabel = `${totalLowStockAlerts} Items`

    return [
      {
        key: 'value',
        label: 'Total Stock Value',
        value: formatCurrency(inventoryMetrics.totalInventoryValue),
        helper: `${inventoryMetrics.totalUnits} total units in inventory`,
        icon: 'account_balance_wallet',
        tone: 'inventory-kpi-card-neutral',
      },
      {
        key: 'alerts',
        label: 'Low Stock Alerts',
        value: lowAlertLabel,
        helper:
          totalLowStockAlerts > 0
            ? 'Requires immediate attention'
            : 'No active stock alerts',
        icon: 'warning',
        tone: totalLowStockAlerts > 0 ? 'inventory-kpi-card-alert' : 'inventory-kpi-card-neutral',
      },
      {
        key: 'active',
        label: 'Active SKUs',
        value: activeSkuCount,
        helper: `Across ${segmentCount || 0} segments`,
        icon: 'inventory_2',
        tone: 'inventory-kpi-card-neutral',
      },
    ]
  }, [activeSkuCount, inventoryMetrics, segmentCount, totalLowStockAlerts])

  const filteredProducts = useMemo(() => {
    const normalizedSearch = normalizeText(productSearchTerm).toLowerCase()

    if (!normalizedSearch) {
      return products
    }

    return products.filter((product) => {
      const searchIndex = [
        product.name,
        product.sku,
        product.brand,
        product.variant,
        product.segment,
      ]
        .join(' ')
        .toLowerCase()

      return searchIndex.includes(normalizedSearch)
    })
  }, [productSearchTerm, products])

  const maxProductStock = useMemo(
    () =>
      products.reduce(
        (currentMax, product) => Math.max(currentMax, Number(product.stockQty || 0)),
        0,
      ),
    [products],
  )

  const maxRawMaterialQty = useMemo(
    () =>
      rawMaterials.reduce(
        (currentMax, material) => Math.max(currentMax, Number(material.availableQty || 0)),
        0,
      ),
    [rawMaterials],
  )

  const criticalRawMaterials = useMemo(() => {
    return [...rawMaterials]
      .sort((left, right) => left.availableQty - right.availableQty)
      .slice(0, 3)
      .map((material) => {
        const availableQty = Number(material.availableQty || 0)
        const stockPercent =
          maxRawMaterialQty > 0
            ? Math.max(4, Math.round((availableQty / maxRawMaterialQty) * 100))
            : 0

        const statusTone =
          availableQty <= 25
            ? 'critical'
            : availableQty <= 60
            ? 'warning'
            : 'healthy'

        const statusLabel =
          statusTone === 'critical'
            ? 'Critical Shortage'
            : statusTone === 'warning'
            ? 'Reorder Recommended'
            : 'Optimal'

        return {
          ...material,
          stockPercent,
          statusTone,
          statusLabel,
        }
      })
  }, [maxRawMaterialQty, rawMaterials])

  const rawMaterialById = useMemo(
    () => new Map(rawMaterials.map((material) => [material.id, material])),
    [rawMaterials],
  )

  const handleSessionFailure = useCallback((error) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      if (typeof onSessionExpired === 'function') {
        onSessionExpired()
      }

      return true
    }

    return false
  }, [onSessionExpired])

  const fetchInventory = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true)
    }

    setErrorMessage('')

    try {
      const [productsPayload, rawMaterialsPayload] = await Promise.all([
        apiRequest('/products', {
          fallbackMessage: 'Could not load products.',
        }),
        apiRequest('/raw-materials', {
          fallbackMessage: 'Could not load raw materials.',
        }),
      ])

      let suppliersPayload = { data: [] }

      try {
        suppliersPayload = await apiRequest('/suppliers', {
          fallbackMessage: 'Could not load suppliers.',
        })
      } catch (supplierError) {
        if (handleSessionFailure(supplierError)) {
          return
        }

        suppliersPayload = { data: [] }
      }

      const normalizedProducts = Array.isArray(productsPayload?.data)
        ? productsPayload.data.map((item, index) => normalizeProduct(item, index))
        : []

      const normalizedSuppliers = Array.isArray(suppliersPayload?.data)
        ? suppliersPayload.data.map((item, index) => normalizeSupplier(item, index))
        : []

      const suppliersById = new Map(normalizedSuppliers.map((item) => [item.id, item.name]))

      const normalizedRawMaterials = Array.isArray(rawMaterialsPayload?.data)
        ? rawMaterialsPayload.data.map((item, index) =>
            normalizeRawMaterial(item, index, suppliersById),
          )
        : []

      setProducts(normalizedProducts)
      setRawMaterials(normalizedRawMaterials)
      setSuppliers(normalizedSuppliers)

      if (!silent) {
        setNotice('Inventory synced with backend database.')
      }
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setProducts([])
      setRawMaterials([])
      setSuppliers([])
      setErrorMessage(error.message || 'Could not load inventory from backend.')
    } finally {
      if (!silent) {
        setIsLoading(false)
      }
    }
  }, [handleSessionFailure])

  useEffect(() => {
    void fetchInventory()
  }, [fetchInventory])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void fetchInventory({ silent: true })
    }, 20000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [fetchInventory])

  const handleTopNavClick = (item) => {
    setActiveTopNav(item)

    if (item === 'Orders' && typeof onBackToOrders === 'function') {
      onBackToOrders()
    }
  }

  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      metrics: inventoryMetrics,
      products,
      rawMaterials,
      suppliers,
    }

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })

    const fileUrl = window.URL.createObjectURL(blob)
    const anchor = document.createElement('a')

    anchor.href = fileUrl
    anchor.download = `inventory-report-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.URL.revokeObjectURL(fileUrl)

    setNotice('Inventory report exported successfully.')
  }

  const handleJumpToProductForm = () => {
    productFormSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  const handleJumpToRawMaterials = () => {
    rawMaterialSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  const handleProductFormChange = (field, value) => {
    setProductForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const handleProductRequirementChange = (index, field, value) => {
    setProductForm((previous) => {
      const requirements = Array.isArray(previous.materialRequirements)
        ? [...previous.materialRequirements]
        : []
      const current = requirements[index] || { ...EMPTY_PRODUCT_REQUIREMENT }

      if (field === 'rawMaterialId') {
        const selectedMaterial = rawMaterialById.get(value)

        requirements[index] = {
          ...current,
          rawMaterialId: value,
          rawMaterialLabel: selectedMaterial
            ? `${selectedMaterial.name} (${selectedMaterial.materialCode})`
            : value
              ? current.rawMaterialLabel
              : '',
          unit: value ? selectedMaterial?.unit || current.unit || '' : '',
        }
      } else {
        requirements[index] = {
          ...current,
          [field]: value,
        }
      }

      return {
        ...previous,
        materialRequirements: requirements,
      }
    })
  }

  const addProductRequirementRow = () => {
    setProductForm((previous) => ({
      ...previous,
      materialRequirements: [...(previous.materialRequirements || []), { ...EMPTY_PRODUCT_REQUIREMENT }],
    }))
  }

  const removeProductRequirementRow = (index) => {
    setProductForm((previous) => {
      const requirements = Array.isArray(previous.materialRequirements)
        ? previous.materialRequirements.filter((_, requirementIndex) => requirementIndex !== index)
        : []

      return {
        ...previous,
        materialRequirements: requirements,
      }
    })
  }

  const startEditingProduct = (product) => {
    setEditingProductId(product.id)
    setProductForm(mapProductToForm(product))
    setErrorMessage('')
    setNotice(`Editing product ${product.name} (${product.sku}).`)
  }

  const cancelEditingProduct = () => {
    setEditingProductId('')
    setProductForm(EMPTY_PRODUCT_FORM)
    setErrorMessage('')
  }

  const submitProductForm = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    const payload = buildProductPayload(productForm)
    const validationMessage = validatePayload(payload)

    if (validationMessage) {
      setErrorMessage(validationMessage)
      return
    }

    setIsSubmitting(true)

    try {
      const responsePayload = await apiRequest(
        isProductEditMode ? `/products/${editingProductId}` : '/products',
        {
          method: isProductEditMode ? 'PATCH' : 'POST',
          body: payload,
          fallbackMessage: isProductEditMode ? 'Failed to update product.' : 'Failed to add product.',
        },
      )

      const savedProduct = normalizeProduct(responsePayload?.data, 0)

      if (isProductEditMode) {
        setProducts((previous) =>
          previous.map((item) => (item.id === editingProductId ? savedProduct : item)),
        )
      } else {
        setProducts((previous) => [savedProduct, ...previous])
      }

      setNotice(isProductEditMode ? 'Product updated successfully.' : 'Product added successfully.')
      setEditingProductId('')
      setProductForm(EMPTY_PRODUCT_FORM)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setErrorMessage(
        error.message ||
          (isProductEditMode ? 'Could not update product. Please try again.' : 'Could not add product.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const deleteProduct = async (product) => {
    const shouldDelete = window.confirm(`Delete product ${product.name} (${product.sku})?`)
    if (!shouldDelete) {
      return
    }

    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await apiRequest(`/products/${product.id}`, {
        method: 'DELETE',
        fallbackMessage: 'Failed to remove product.',
      })

      setProducts((previous) => previous.filter((item) => item.id !== product.id))

      if (editingProductId === product.id) {
        setEditingProductId('')
        setProductForm(EMPTY_PRODUCT_FORM)
      }

      setNotice('Product removed successfully.')
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setErrorMessage('Could not remove product. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRawMaterialFormChange = (field, value) => {
    setRawMaterialForm((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const startEditingRawMaterial = (material) => {
    setEditingRawMaterialId(material.id)
    setRawMaterialForm(mapRawMaterialToForm(material))
    setErrorMessage('')
    setNotice(`Editing raw material ${material.name} (${material.materialCode}).`)
  }

  const cancelEditingRawMaterial = () => {
    setEditingRawMaterialId('')
    setRawMaterialForm(EMPTY_RAW_MATERIAL_FORM)
    setErrorMessage('')
  }

  const submitRawMaterialForm = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    const payload = buildRawMaterialPayload(rawMaterialForm)
    const validationMessage = validateRawMaterialPayload(payload)

    if (validationMessage) {
      setErrorMessage(validationMessage)
      return
    }

    setIsSubmitting(true)

    try {
      const responsePayload = await apiRequest(
        isRawMaterialEditMode ? `/raw-materials/${editingRawMaterialId}` : '/raw-materials',
        {
          method: isRawMaterialEditMode ? 'PATCH' : 'POST',
          body: payload,
          fallbackMessage: isRawMaterialEditMode
            ? 'Failed to update raw material.'
            : 'Failed to add raw material.',
        },
      )

      const suppliersById = new Map(suppliers.map((item) => [item.id, item.name]))
      const savedMaterial = normalizeRawMaterial(responsePayload?.data, 0, suppliersById)

      if (isRawMaterialEditMode) {
        setRawMaterials((previous) =>
          previous.map((item) => (item.id === editingRawMaterialId ? savedMaterial : item)),
        )
      } else {
        setRawMaterials((previous) => [savedMaterial, ...previous])
      }

      setNotice(
        isRawMaterialEditMode
          ? 'Raw material updated successfully.'
          : 'Raw material added successfully.',
      )
      setEditingRawMaterialId('')
      setRawMaterialForm(EMPTY_RAW_MATERIAL_FORM)
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setErrorMessage(
        error.message ||
          (isRawMaterialEditMode
            ? 'Could not update raw material. Please try again.'
            : 'Could not add raw material.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const deleteRawMaterial = async (material) => {
    const shouldDelete = window.confirm(
      `Delete raw material ${material.name} (${material.materialCode})?`,
    )

    if (!shouldDelete) {
      return
    }

    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await apiRequest(`/raw-materials/${material.id}`, {
        method: 'DELETE',
        fallbackMessage: 'Failed to remove raw material.',
      })

      setRawMaterials((previous) => previous.filter((item) => item.id !== material.id))

      if (editingRawMaterialId === material.id) {
        setEditingRawMaterialId('')
        setRawMaterialForm(EMPTY_RAW_MATERIAL_FORM)
      }

      setNotice('Raw material removed successfully.')
    } catch (error) {
      if (handleSessionFailure(error)) {
        return
      }

      setErrorMessage(error.message || 'Could not remove raw material. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="inventory-page">
      <header className="inventory-topbar">
        <div className="inventory-topbar-left">
          <div className="inventory-brand-block">
            <h1 className="inventory-brand">ANAYA WAMS</h1>
            <p className="inventory-subtitle">Inventory Management Workspace</p>
          </div>

          <nav className="inventory-top-nav" aria-label="Top navigation">
            {TOP_NAV_ITEMS.map((item) => (
              <button
                key={item}
                type="button"
                className={
                  item === activeTopNav
                    ? 'inventory-top-link inventory-top-link-active'
                    : 'inventory-top-link'
                }
                onClick={() => handleTopNavClick(item)}
              >
                {item}
              </button>
            ))}
          </nav>
        </div>

        <div className="inventory-topbar-actions">
          <button type="button" className="inventory-icon-btn" aria-label="Notifications">
            <span className="material-symbols-outlined">notifications</span>
          </button>

          <div className="inventory-user-chip" aria-hidden="true">
            AW
          </div>

          <button type="button" className="inventory-refresh-btn" onClick={() => void fetchInventory()}>
            Refresh Inventory
          </button>
        </div>
      </header>

      <main className="inventory-main">
        <section className="inventory-page-head">
          <div className="inventory-page-head-copy">
            <h2>Inventory Management</h2>
            <p>
              Manage automotive catalog, track variants, and monitor raw material stocks from a
              single workspace.
            </p>
          </div>

          <div className="inventory-page-head-actions">
            <button type="button" className="inventory-secondary-btn" onClick={handleExportReport}>
              <span className="material-symbols-outlined">download</span>
              Export Report
            </button>
            <button type="button" className="inventory-primary-btn" onClick={handleJumpToProductForm}>
              <span className="material-symbols-outlined">add</span>
              Add Product
            </button>
          </div>
        </section>

        <section className="inventory-hero">
          <div className="inventory-hero-copy">
            <p className="inventory-hero-kicker">Inventory Control Center</p>
            <h3>
              {`Live records: ${products.length + rawMaterials.length}`}<span>{' • '}</span>
              inventory and procurement insights are updated continuously.
            </h3>
          </div>

          <div className="inventory-hero-meta">
            <span className={inventoryHealthClass}>{inventoryHealthLabel}</span>
          </div>
        </section>

        <section className="inventory-kpi-row">
          {inventoryKpiCards.map((card) => (
            <article key={card.key} className={`inventory-kpi-card ${card.tone}`}>
              <div className="inventory-kpi-icon" aria-hidden="true">
                <span className="material-symbols-outlined">{card.icon}</span>
              </div>
              <div className="inventory-kpi-content">
                <p>{card.label}</p>
                <strong>{card.value}</strong>
                <small>{card.helper}</small>
              </div>
            </article>
          ))}
        </section>

        {notice ? <div className="inventory-notice">{notice}</div> : null}
        {errorMessage ? <div className="inventory-error">{errorMessage}</div> : null}

        <section className="inventory-layout">
          <article className="inventory-products-panel">
            <div className="inventory-panel-head">
              <div className="inventory-panel-title-block">
                <h2>Products Catalog</h2>
                <p>Manage product records, stock quantity, and BOM coverage.</p>
              </div>

              <div className="inventory-products-tools">
                <span>{`${filteredProducts.length} of ${products.length}`}</span>
                <label className="inventory-products-search" htmlFor="inventory-product-search">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    search
                  </span>
                  <input
                    id="inventory-product-search"
                    type="text"
                    value={productSearchTerm}
                    onChange={(event) => setProductSearchTerm(event.target.value)}
                    placeholder="Search by SKU, name, brand"
                    aria-label="Search products"
                  />
                </label>
              </div>
            </div>

            {isLoading ? (
              <div className="inventory-loading">Loading products...</div>
            ) : (
              <>
                <div className="inventory-table-wrap inventory-table-wrap-products">
                  <table className="inventory-table">
                    <thead>
                      <tr>
                        <th>Image</th>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Segment</th>
                        <th>Unit Price</th>
                        <th>Current Qty</th>
                        <th>Lead Time</th>
                        <th>Demand</th>
                        <th>Raw Material BOM</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="inventory-empty">
                            No products match your search.
                          </td>
                        </tr>
                      ) : (
                        filteredProducts.map((product) => (
                          <tr key={product.id}>
                            <td className="inventory-image-cell">
                              <img
                                src={product.imageUrl || PRODUCT_IMAGE_PLACEHOLDER}
                                alt={product.name}
                                className="inventory-product-image"
                                loading="lazy"
                                onError={(event) => {
                                  event.currentTarget.onerror = null
                                  event.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER
                                }}
                              />
                            </td>
                            <td>
                              <div className="inventory-product-main">
                                <strong>{product.name}</strong>
                                <small className="inventory-product-sub">
                                  {[product.brand, product.variant].filter(Boolean).join(' | ') ||
                                    'No brand or variant'}
                                </small>
                                {product.description ? (
                                  <small className="inventory-product-description">{product.description}</small>
                                ) : null}
                              </div>
                            </td>
                            <td>{product.sku}</td>
                            <td>{product.segment || 'General'}</td>
                            <td>{formatCurrency(product.unitPrice)}</td>
                            <td>
                              <div
                                className={
                                  product.stockQty <= 5
                                    ? 'inventory-stock-reading inventory-stock-reading-low'
                                    : 'inventory-stock-reading'
                                }
                              >
                                {product.stockQty} {product.unit}
                              </div>
                              <div className="inventory-stock-track inventory-stock-track-product" aria-hidden="true">
                                <i
                                  className={
                                    product.stockQty <= 5
                                      ? 'inventory-stock-track-fill inventory-stock-track-warning'
                                      : 'inventory-stock-track-fill inventory-stock-track-healthy'
                                  }
                                  style={{
                                    width: `${
                                      maxProductStock > 0
                                        ? Math.max(
                                            6,
                                            Math.round((Number(product.stockQty || 0) / maxProductStock) * 100),
                                          )
                                        : 0
                                    }%`,
                                  }}
                                />
                              </div>
                            </td>
                            <td>{product.leadTimeDays} days</td>
                            <td>{product.demandIndex}/100</td>
                            <td>
                              {product.materialRequirements.length === 0 ? (
                                <small className="inventory-inline-note">No mapping</small>
                              ) : (
                                <div className="inventory-bom-list">
                                  {product.materialRequirements.slice(0, 2).map((requirement) => (
                                    <span
                                      key={`${product.id}-${requirement.rawMaterialId}`}
                                      className="coverage-badge"
                                    >
                                      {`${requirement.rawMaterialCode}: ${requirement.requiredQty} ${
                                        requirement.unit || 'units'
                                      }`}
                                    </span>
                                  ))}
                                  {product.materialRequirements.length > 2 ? (
                                    <small className="inventory-product-sub">
                                      {`+${product.materialRequirements.length - 2} more`}
                                    </small>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td>
                              <span
                                className={
                                  product.isActive
                                    ? 'coverage-badge coverage-badge-covered'
                                    : 'coverage-badge inventory-status-inactive'
                                }
                              >
                                {product.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td>
                              <div className="inventory-row-actions">
                                <button
                                  type="button"
                                  onClick={() => startEditingProduct(product)}
                                  disabled={isSubmitting}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="danger-btn"
                                  onClick={() => void deleteProduct(product)}
                                  disabled={isSubmitting}
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="inventory-table-footer">
                  <span>{`Showing ${filteredProducts.length} of ${products.length} product entries`}</span>
                  <button type="button" className="inventory-secondary-btn" onClick={handleJumpToRawMaterials}>
                    Manage Materials
                  </button>
                </div>
              </>
            )}
          </article>

          <aside className="inventory-side-panel">
            <article className="inventory-critical-card">
              <div className="inventory-critical-head">
                <h2>Critical Raw Materials</h2>
                <button type="button" onClick={handleJumpToRawMaterials}>
                  View All
                </button>
              </div>

              {criticalRawMaterials.length === 0 ? (
                <p className="inventory-critical-empty">No raw material data available yet.</p>
              ) : (
                <div className="inventory-critical-list">
                  {criticalRawMaterials.map((material) => (
                    <article key={material.id} className="inventory-critical-row">
                      <div className="inventory-critical-row-head">
                        <span>{material.name}</span>
                        <strong>{`${material.availableQty} ${material.unit}`}</strong>
                      </div>
                      <div className="inventory-stock-track" aria-hidden="true">
                        <i
                          className={`inventory-stock-track-fill inventory-stock-track-${material.statusTone}`}
                          style={{ width: `${material.stockPercent}%` }}
                        />
                      </div>
                      <p className={`inventory-stock-status inventory-stock-status-${material.statusTone}`}>
                        {`Status: ${material.statusLabel}`}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </article>

            <article className="inventory-action-card">
              <h3>Need to adjust stock?</h3>
              <p>
                Run a cycle count or update incoming material entries directly from this inventory
                console.
              </p>
              <button type="button" onClick={handleJumpToRawMaterials}>
                Record Shipment
              </button>
            </article>

            <article className="inventory-add-card" ref={productFormSectionRef}>
              <div className="inventory-add-head">
                <h2>{isProductEditMode ? 'Edit Product' : 'Add Product'}</h2>
                <p>
                  {isProductEditMode
                    ? 'Update existing product details and mapping.'
                    : 'Create a product with pricing, stock, and raw-material requirements.'}
                </p>
              </div>
              <form onSubmit={submitProductForm} className="inventory-form">
                <div className="inventory-form-grid">
                  <label>
                    Product Name
                    <input
                      type="text"
                      value={productForm.name}
                      onChange={(event) => handleProductFormChange('name', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    SKU
                    <input
                      type="text"
                      value={productForm.sku}
                      onChange={(event) => handleProductFormChange('sku', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Brand
                    <input
                      type="text"
                      value={productForm.brand}
                      onChange={(event) => handleProductFormChange('brand', event.target.value)}
                    />
                  </label>

                  <label>
                    Variant
                    <input
                      type="text"
                      value={productForm.variant}
                      onChange={(event) => handleProductFormChange('variant', event.target.value)}
                    />
                  </label>

                  <label>
                    Segment
                    <input
                      type="text"
                      value={productForm.segment}
                      onChange={(event) => handleProductFormChange('segment', event.target.value)}
                    />
                  </label>

                  <label>
                    Unit Price
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.unitPrice}
                      onChange={(event) => handleProductFormChange('unitPrice', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Stock Quantity
                    <input
                      type="number"
                      min="0"
                      value={productForm.stockQty}
                      onChange={(event) => handleProductFormChange('stockQty', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Unit
                    <input
                      type="text"
                      value={productForm.unit}
                      onChange={(event) => handleProductFormChange('unit', event.target.value)}
                    />
                  </label>

                  <label>
                    Fuel Type
                    <input
                      type="text"
                      value={productForm.fuelType}
                      onChange={(event) => handleProductFormChange('fuelType', event.target.value)}
                    />
                  </label>

                  <label>
                    Transmission
                    <input
                      type="text"
                      value={productForm.transmission}
                      onChange={(event) => handleProductFormChange('transmission', event.target.value)}
                    />
                  </label>

                  <label>
                    Engine
                    <input
                      type="text"
                      value={productForm.engine}
                      onChange={(event) => handleProductFormChange('engine', event.target.value)}
                    />
                  </label>

                  <label>
                    Power
                    <input
                      type="text"
                      value={productForm.power}
                      onChange={(event) => handleProductFormChange('power', event.target.value)}
                    />
                  </label>

                  <label>
                    Mileage
                    <input
                      type="text"
                      value={productForm.mileage}
                      onChange={(event) => handleProductFormChange('mileage', event.target.value)}
                    />
                  </label>

                  <label>
                    Seating
                    <input
                      type="number"
                      min="1"
                      max="12"
                      value={productForm.seating}
                      onChange={(event) => handleProductFormChange('seating', event.target.value)}
                    />
                  </label>

                  <label>
                    Warehouse
                    <input
                      type="text"
                      value={productForm.warehouse}
                      onChange={(event) => handleProductFormChange('warehouse', event.target.value)}
                    />
                  </label>

                  <label>
                    Launch Tag
                    <input
                      type="text"
                      value={productForm.launchTag}
                      onChange={(event) => handleProductFormChange('launchTag', event.target.value)}
                    />
                  </label>

                  <label>
                    Lead Time (Days)
                    <input
                      type="number"
                      min="0"
                      value={productForm.leadTimeDays}
                      onChange={(event) => handleProductFormChange('leadTimeDays', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Demand Index
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={productForm.demandIndex}
                      onChange={(event) => handleProductFormChange('demandIndex', event.target.value)}
                      required
                    />
                  </label>

                  <label className="inventory-form-full-width">
                    Product Image URL
                    <input
                      type="url"
                      value={productForm.imageUrl}
                      onChange={(event) => handleProductFormChange('imageUrl', event.target.value)}
                      placeholder="https://..."
                    />
                  </label>

                  <label className="inventory-form-full-width">
                    Description
                    <textarea
                      value={productForm.description}
                      onChange={(event) => handleProductFormChange('description', event.target.value)}
                      rows={3}
                    />
                  </label>

                  <div className="inventory-form-full-width inventory-requirements-block">
                    <div className="inventory-requirements-head">
                      <strong>Raw Materials Required (Per Product Unit)</strong>
                      <button
                        type="button"
                        className="inventory-secondary-btn"
                        onClick={addProductRequirementRow}
                        disabled={isSubmitting || rawMaterials.length === 0}
                      >
                        Add Mapping
                      </button>
                    </div>

                    {productForm.materialRequirements.length === 0 ? (
                      <p className="inventory-form-hint">No raw material mapping added yet.</p>
                    ) : (
                      <div className="inventory-requirements-list">
                        {productForm.materialRequirements.map((requirement, requirementIndex) => (
                          <div
                            key={`requirement-${requirementIndex}`}
                            className="inventory-requirement-row"
                          >
                            <label>
                              Raw Material
                              <select
                                value={requirement.rawMaterialId}
                                onChange={(event) =>
                                  handleProductRequirementChange(
                                    requirementIndex,
                                    'rawMaterialId',
                                    event.target.value,
                                  )
                                }
                                required
                              >
                                <option value="">Select raw material</option>
                                {rawMaterials.map((material) => (
                                  <option key={material.id} value={material.id}>
                                    {`${material.name} (${material.materialCode})`}
                                  </option>
                                ))}
                                {requirement.rawMaterialId &&
                                !rawMaterialById.has(requirement.rawMaterialId) ? (
                                  <option value={requirement.rawMaterialId}>
                                    {requirement.rawMaterialLabel || requirement.rawMaterialId}
                                  </option>
                                ) : null}
                              </select>
                            </label>

                            <label>
                              Required Qty
                              <input
                                type="number"
                                min="0.001"
                                step="0.001"
                                value={requirement.requiredQty}
                                onChange={(event) =>
                                  handleProductRequirementChange(
                                    requirementIndex,
                                    'requiredQty',
                                    event.target.value,
                                  )
                                }
                                required
                              />
                            </label>

                            <label>
                              Unit
                              <input
                                type="text"
                                value={requirement.unit}
                                onChange={(event) =>
                                  handleProductRequirementChange(
                                    requirementIndex,
                                    'unit',
                                    event.target.value,
                                  )
                                }
                                placeholder="kg"
                              />
                            </label>

                            <button
                              type="button"
                              className="inventory-secondary-btn inventory-requirement-remove-btn"
                              onClick={() => removeProductRequirementRow(requirementIndex)}
                              disabled={isSubmitting}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="inventory-checkbox-row inventory-form-full-width">
                    <input
                      type="checkbox"
                      checked={productForm.isActive}
                      onChange={(event) => handleProductFormChange('isActive', event.target.checked)}
                    />
                    Active Product
                  </label>
                </div>

                <div className="inventory-form-actions">
                  <button type="submit" className="inventory-primary-btn" disabled={isSubmitting}>
                    {isProductEditMode ? 'Save Product' : 'Add Product'}
                  </button>

                  {isProductEditMode ? (
                    <button
                      type="button"
                      className="inventory-secondary-btn"
                      onClick={cancelEditingProduct}
                      disabled={isSubmitting}
                    >
                      Cancel Edit
                    </button>
                  ) : null}
                </div>
              </form>
            </article>

            <article className="inventory-raw-card" ref={rawMaterialSectionRef}>
              <div className="inventory-panel-head">
                <div className="inventory-panel-title-block">
                  <h2>{isRawMaterialEditMode ? 'Edit Raw Material' : 'Add Raw Material'}</h2>
                  <p>Track supplier-linked material cost and available quantity.</p>
                </div>
                <span>{rawMaterials.length} records</span>
              </div>

              <form onSubmit={submitRawMaterialForm} className="inventory-form inventory-raw-form">
                <div className="inventory-form-grid">
                  <label>
                    Material Name
                    <input
                      type="text"
                      value={rawMaterialForm.name}
                      onChange={(event) => handleRawMaterialFormChange('name', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Material Code
                    <input
                      type="text"
                      value={rawMaterialForm.materialCode}
                      onChange={(event) =>
                        handleRawMaterialFormChange('materialCode', event.target.value)
                      }
                      required
                    />
                  </label>

                  <label>
                    Unit Cost
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={rawMaterialForm.unitCost}
                      onChange={(event) => handleRawMaterialFormChange('unitCost', event.target.value)}
                      required
                    />
                  </label>

                  <label>
                    Available Qty
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={rawMaterialForm.availableQty}
                      onChange={(event) =>
                        handleRawMaterialFormChange('availableQty', event.target.value)
                      }
                      required
                    />
                  </label>

                  <label>
                    Unit
                    <input
                      type="text"
                      value={rawMaterialForm.unit}
                      onChange={(event) => handleRawMaterialFormChange('unit', event.target.value)}
                    />
                  </label>

                  <label>
                    Supplier
                    <select
                      value={rawMaterialForm.supplierId}
                      onChange={(event) => handleRawMaterialFormChange('supplierId', event.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {suppliers.map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="inventory-form-full-width">
                    Description
                    <textarea
                      rows={2}
                      value={rawMaterialForm.description}
                      onChange={(event) =>
                        handleRawMaterialFormChange('description', event.target.value)
                      }
                    />
                  </label>

                  <label className="inventory-checkbox-row inventory-form-full-width">
                    <input
                      type="checkbox"
                      checked={rawMaterialForm.isActive}
                      onChange={(event) =>
                        handleRawMaterialFormChange('isActive', event.target.checked)
                      }
                    />
                    Active Raw Material
                  </label>
                </div>

                <div className="inventory-form-actions">
                  <button type="submit" className="inventory-primary-btn" disabled={isSubmitting}>
                    {isRawMaterialEditMode ? 'Save Raw Material' : 'Add Raw Material'}
                  </button>

                  {isRawMaterialEditMode ? (
                    <button
                      type="button"
                      className="inventory-secondary-btn"
                      onClick={cancelEditingRawMaterial}
                      disabled={isSubmitting}
                    >
                      Cancel Edit
                    </button>
                  ) : null}
                </div>
              </form>

              {isLoading ? (
                <div className="inventory-loading">Loading raw materials...</div>
              ) : (
                <div className="inventory-table-wrap inventory-table-wrap-raw">
                  <table className="inventory-table raw-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Code</th>
                        <th>Unit Cost</th>
                        <th>Current Qty</th>
                        <th>Unit</th>
                        <th>Supplier</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rawMaterials.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="inventory-empty">
                            No raw materials found in database.
                          </td>
                        </tr>
                      ) : (
                        rawMaterials.map((material) => (
                          <tr key={material.id}>
                            <td>{material.name}</td>
                            <td>{material.materialCode}</td>
                            <td>{formatCurrency(material.unitCost)}</td>
                            <td>{material.availableQty}</td>
                            <td>{material.unit}</td>
                            <td>{material.supplierName}</td>
                            <td>
                              <span
                                className={
                                  material.isActive
                                    ? 'coverage-badge coverage-badge-covered'
                                    : 'coverage-badge inventory-status-inactive'
                                }
                              >
                                {material.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td>
                              <div className="inventory-row-actions">
                                <button
                                  type="button"
                                  onClick={() => startEditingRawMaterial(material)}
                                  disabled={isSubmitting}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="danger-btn"
                                  onClick={() => void deleteRawMaterial(material)}
                                  disabled={isSubmitting}
                                >
                                  Remove
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </aside>
        </section>
      </main>
    </div>
  )
}

export default InventoryManagementPage
