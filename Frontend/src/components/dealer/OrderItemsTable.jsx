import CarVisualCard from './CarVisualCard'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const DAY_MS = 24 * 60 * 60 * 1000

function getEtaLabel(expectedDate) {
  if (!expectedDate) {
    return 'ETA pending'
  }

  const now = new Date()
  const expected = new Date(expectedDate)

  if (Number.isNaN(expected.getTime())) {
    return 'ETA pending'
  }

  const differenceInDays = Math.ceil((expected.getTime() - now.getTime()) / DAY_MS)

  if (differenceInDays <= 0) {
    return 'ETA today'
  }

  return `ETA ${differenceInDays} days`
}

function OrderItemsTable({ items, onUpdateItem, onRemoveItem }) {
  if (!items.length) {
    return (
      <div className="order-items-empty">
        <p>No products selected yet.</p>
        <small>Add products from catalog to start your order.</small>
      </div>
    )
  }

  return (
    <div className="order-items-stack">
      {items.map((item) => {
        const stockUsagePercent = Math.min(Math.round((item.quantity / item.stock) * 100), 100)

        return (
          <article key={item.sku} className="order-item-card">
            <div className="order-item-top-row">
              <div className="item-product-wrap">
                <div className="item-car-visual">
                  <CarVisualCard
                    compact
                    name={item.productName}
                    segment={item.segment}
                    fuelType={item.fuelType}
                    launchTag={item.launchTag}
                  />
                </div>
                <div>
                  <p className="item-title">{item.productName}</p>
                  <small>{item.sku}</small>
                  <p className="item-meta">{item.variant}</p>
                </div>
              </div>

              <div className="order-item-head-right">
                <span className="eta-pill">{getEtaLabel(item.expectedDate)}</span>
                <button
                  type="button"
                  className="danger-link"
                  onClick={() => onRemoveItem(item.sku)}
                  aria-label={`Remove ${item.productName}`}
                >
                  Remove
                </button>
              </div>
            </div>

            <div className="item-badge-row">
              <span>{item.brand}</span>
              <span>{item.segment}</span>
              <span>{item.fuelType}</span>
              <span>{item.transmission}</span>
              <span>{item.engine}</span>
              <span>{item.mileage}</span>
            </div>

            <div className="order-item-form-grid">
              <label className="qty-control">
                Quantity
                <div className="qty-stepper">
                  <button
                    type="button"
                    onClick={() => onUpdateItem(item.sku, 'quantity', String(item.quantity - 1))}
                    aria-label={`Decrease quantity for ${item.productName}`}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={item.stock}
                    value={item.quantity}
                    onChange={(event) => onUpdateItem(item.sku, 'quantity', event.target.value)}
                    aria-label={`Quantity for ${item.productName}`}
                  />
                  <button
                    type="button"
                    onClick={() => onUpdateItem(item.sku, 'quantity', String(item.quantity + 1))}
                    aria-label={`Increase quantity for ${item.productName}`}
                  >
                    +
                  </button>
                </div>
              </label>

              <label>
                Required Date
                <input
                  type="date"
                  value={item.requiredDate}
                  onChange={(event) => onUpdateItem(item.sku, 'requiredDate', event.target.value)}
                  aria-label={`Required date for ${item.productName}`}
                />
              </label>

              <label>
                Expected Date
                <input
                  type="date"
                  value={item.expectedDate}
                  onChange={(event) => onUpdateItem(item.sku, 'expectedDate', event.target.value)}
                  aria-label={`Expected date for ${item.productName}`}
                />
              </label>

              <label className="note-field">
                Delivery Note
                <input
                  type="text"
                  maxLength={120}
                  placeholder="Mention special handling, color priority, etc."
                  value={item.note}
                  onChange={(event) => onUpdateItem(item.sku, 'note', event.target.value)}
                  aria-label={`Note for ${item.productName}`}
                />
              </label>
            </div>

            <div className="order-item-footer">
              <div className="stock-usage-block">
                <div>
                  <span>Stock usage</span>
                  <strong>
                    {item.quantity}/{item.stock}
                  </strong>
                </div>
                <div className="stock-usage-track" aria-hidden="true">
                  <i style={{ width: `${stockUsagePercent}%` }} />
                </div>
              </div>

              <div className="order-item-total">
                <span>Line Total</span>
                <strong>{currency.format(item.quantity * item.unitPrice)}</strong>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export default OrderItemsTable
