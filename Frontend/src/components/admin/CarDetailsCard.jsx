function CarDetailsCard({ model, spec, sku, quantity, allocatedDate }) {
  return (
    <article className="car-details-card" aria-label={`Car details for ${model}`}>
      <div className="car-details-top">
        <div>
          <h4 className="car-details-title">{model}</h4>
          <p className="car-details-spec">{spec}</p>
        </div>
        <span className="car-details-chip">{sku}</span>
      </div>

      <div className="car-details-metrics">
        <span className="car-details-metric">
          <span className="material-symbols-outlined">inventory_2</span>
          {`${String(quantity).padStart(2, '0')} Units`}
        </span>
        <span className="car-details-metric">
          <span className="material-symbols-outlined">event</span>
          {allocatedDate}
        </span>
      </div>
    </article>
  )
}

export default CarDetailsCard
