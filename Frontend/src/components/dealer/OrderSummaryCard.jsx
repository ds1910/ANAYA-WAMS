const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function OrderSummaryCard({
  itemCount,
  readyItemsCount,
  missingDealerFields,
  orderReadinessPercent,
  dispatchWindow,
  validationIssueCount,
  subtotal,
  tax,
  deliveryHandling,
  grandTotal,
  isSubmitting,
  onPlaceOrder,
}) {
  return (
    <aside className="order-summary-card">
      <p className="summary-kicker">Order Summary</p>
      <p className="summary-item-count">{itemCount} items selected</p>

      <div className="summary-readiness">
        <div>
          <span>Order Readiness</span>
          <strong>{orderReadinessPercent}%</strong>
        </div>
        <div className="summary-readiness-track" aria-hidden="true">
          <i style={{ width: `${orderReadinessPercent}%` }} />
        </div>
      </div>

      <div className="summary-meta-list">
        <p>
          <span>Configured items</span>
          <strong>
            {readyItemsCount}/{itemCount || 0}
          </strong>
        </p>
        <p>
          <span>Missing dealer fields</span>
          <strong>{missingDealerFields}</strong>
        </p>
        <p>
          <span>Validation issues</span>
          <strong>{validationIssueCount}</strong>
        </p>
        <p>
          <span>Dispatch window</span>
          <strong>{dispatchWindow}</strong>
        </p>
      </div>

      <dl>
        <div>
          <dt>Subtotal</dt>
          <dd>{currency.format(subtotal)}</dd>
        </div>
        <div>
          <dt>Tax (GST 18%)</dt>
          <dd>{currency.format(tax)}</dd>
        </div>
        <div>
          <dt>Delivery Handling</dt>
          <dd>{currency.format(deliveryHandling)}</dd>
        </div>
      </dl>

      <div className="summary-total-row">
        <span>Grand Total</span>
        <strong>{currency.format(grandTotal)}</strong>
      </div>

      <button
        type="button"
        className="place-order-btn"
        onClick={onPlaceOrder}
        disabled={isSubmitting || itemCount === 0}
      >
        {isSubmitting ? 'Placing Order...' : 'Place Order'}
      </button>
    </aside>
  )
}

export default OrderSummaryCard
