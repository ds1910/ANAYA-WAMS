import { useState } from 'react'
import CarVisualCard from './CarVisualCard'

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function CatalogProductCard({ product, onAddToOrder, getQuantityInOrder }) {
  const [expanded, setExpanded] = useState(false)
  const addedQty = getQuantityInOrder(product.sku)
  const normalizedStock = Math.max(0, Number(product.stock || 0))
  const isOutOfStock = normalizedStock <= 0
  const stockFill =
    normalizedStock <= 0 ? 0 : Math.min(Math.max((normalizedStock / 25) * 100, 10), 100)
  const onRoadEstimate = Math.round(product.price * 1.13)

  return (
    <article key={product.sku} className={`catalog-card ${addedQty ? 'selected' : ''} ${isOutOfStock ? 'catalog-card-out' : ''}`}>
      <CarVisualCard
        name={product.name}
        segment={product.segment}
        fuelType={product.fuelType}
        launchTag={product.launchTag}
      />

      <div className="catalog-card-top">
        <div>
          <h3>{product.name}</h3>
          <p>
            {product.variant} | SKU: {product.sku}
          </p>
        </div>
        <span className={isOutOfStock ? 'stock-pill stock-pill-out' : 'stock-pill'}>
          {isOutOfStock ? 'Out of Stock' : `Stock: ${normalizedStock}`}
        </span>
      </div>

      <div className="catalog-meta-row">
        <span>{product.brand}</span>
        <span>{product.fuelType}</span>
        <span>{product.transmission}</span>
        <span>Demand {product.demandIndex}/100</span>
      </div>

      <div className="catalog-price-note">
        <span>Ex-showroom</span>
        <strong>{currency.format(product.price)}</strong>
        <small>Approx on-road {currency.format(onRoadEstimate)}</small>
      </div>

      <div
        className={isOutOfStock ? 'stock-meter stock-meter-out' : 'stock-meter'}
        aria-label={`Inventory level for ${product.name}`}
      >
        <i style={{ width: `${stockFill}%` }} />
      </div>

      <div className="catalog-card-bottom">
        <strong>{currency.format(product.price)}</strong>
        <div className="catalog-action-group">
          <button type="button" className="ghost-btn" onClick={() => setExpanded((open) => !open)}>
            {expanded ? 'Hide Specs' : 'View Specs'}
          </button>
          {isOutOfStock ? (
            <span className="catalog-out-pill">Out of Stock</span>
          ) : (
            <button type="button" onClick={() => onAddToOrder(product)}>
              {addedQty ? `Added (${addedQty})` : 'Add'}
            </button>
          )}
        </div>
      </div>

      {expanded ? (
        <div className="catalog-spec-grid">
          <p>
            <span>Engine</span>
            <strong>{product.engine}</strong>
          </p>
          <p>
            <span>Power</span>
            <strong>{product.power}</strong>
          </p>
          <p>
            <span>Mileage</span>
            <strong>{product.mileage}</strong>
          </p>
          <p>
            <span>Seating</span>
            <strong>{product.seating} seats</strong>
          </p>
          <p>
            <span>Warehouse</span>
            <strong>{product.warehouse}</strong>
          </p>
          <p>
            <span>ETA</span>
            <strong>{product.leadTimeDays} days</strong>
          </p>
        </div>
      ) : null}
    </article>
  )
}

function CatalogPanel({
  products,
  searchTerm,
  onSearchChange,
  segmentFilter,
  onSegmentFilterChange,
  segmentOptions,
  sortBy,
  onSortByChange,
  sortOptions,
  catalogUpdatedAt,
  onAddToOrder,
  getQuantityInOrder,
}) {
  return (
    <section className="catalog-panel">
      <div className="catalog-panel-head">
        <div className="catalog-head-top">
          <h2>Product Catalog</h2>
          <p className="catalog-live-pill">Updated: {catalogUpdatedAt}</p>
        </div>

        <label className="catalog-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="text"
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by model, SKU, brand"
            aria-label="Search products"
          />
        </label>

        <div className="catalog-toolbar" role="group" aria-label="Catalog controls">
          <label>
            Segment
            <select
              value={segmentFilter}
              onChange={(event) => onSegmentFilterChange(event.target.value)}
            >
              {segmentOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label>
            Sort
            <select value={sortBy} onChange={(event) => onSortByChange(event.target.value)}>
              {Object.entries(sortOptions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="catalog-list">
        {products.length === 0 ? (
          <p className="catalog-empty">No products match your search.</p>
        ) : (
          products.map((product) => (
            <CatalogProductCard
              key={product.sku}
              product={product}
              onAddToOrder={onAddToOrder}
              getQuantityInOrder={getQuantityInOrder}
            />
          ))
        )}
      </div>
    </section>
  )
}

export default CatalogPanel
