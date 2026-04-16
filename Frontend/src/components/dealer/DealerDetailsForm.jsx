function DealerDetailsForm({ dealerDetails, onFieldChange, completionPercent, lockDealerCode = false }) {
  return (
    <section className="dealer-form-card">
      <div className="section-title-wrap">
        <h2>Dealer and Delivery Details</h2>
        <p>Fill required details before placing the order.</p>
      </div>

      <div className="form-completion">
        <div>
          <span>Dealer profile completion</span>
          <strong>{completionPercent}%</strong>
        </div>
        <div className="form-completion-track" aria-hidden="true">
          <i style={{ width: `${completionPercent}%` }} />
        </div>
      </div>

      <div className="dealer-form-grid">
        <label>
          Dealer Name *
          <input
            type="text"
            value={dealerDetails.dealerName}
            onChange={(event) => onFieldChange('dealerName', event.target.value)}
          />
        </label>

        <label>
          Dealer Code *
          <input
            type="text"
            value={dealerDetails.dealerCode}
            onChange={(event) => onFieldChange('dealerCode', event.target.value)}
            readOnly={lockDealerCode}
          />
        </label>

        <label>
          Contact Person *
          <input
            type="text"
            value={dealerDetails.contactPerson}
            onChange={(event) => onFieldChange('contactPerson', event.target.value)}
          />
        </label>

        <label>
          Phone *
          <input
            type="tel"
            value={dealerDetails.phone}
            onChange={(event) => onFieldChange('phone', event.target.value)}
          />
        </label>

        <label>
          Email *
          <input
            type="email"
            value={dealerDetails.email}
            onChange={(event) => onFieldChange('email', event.target.value)}
          />
        </label>

        <label>
          GST Number *
          <input
            type="text"
            value={dealerDetails.gstNumber}
            onChange={(event) => onFieldChange('gstNumber', event.target.value)}
          />
        </label>

        <label className="full-width">
          Delivery Address *
          <textarea
            rows="2"
            value={dealerDetails.deliveryAddress}
            onChange={(event) => onFieldChange('deliveryAddress', event.target.value)}
          />
        </label>

        <label className="full-width">
          Order Note
          <textarea
            rows="2"
            value={dealerDetails.orderNote}
            onChange={(event) => onFieldChange('orderNote', event.target.value)}
            placeholder="Optional message for dispatch team"
          />
        </label>
      </div>
    </section>
  )
}

export default DealerDetailsForm
