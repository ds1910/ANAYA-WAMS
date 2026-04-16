function getModelCode(name) {
  const code = String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

  return code || 'CAR'
}

function CarVisualCard({ name, segment, fuelType, launchTag = 'LIVE', compact = false }) {
  const modelCode = getModelCode(name)

  return (
    <div className={compact ? 'car-visual-card car-visual-card-compact' : 'car-visual-card'}>
      <div className="car-visual-head">
        <strong>{modelCode}</strong>
        <span>{segment || 'GENERAL'}</span>
      </div>

      <div className="car-visual-track" aria-hidden="true">
        <i />
      </div>

      <div className="car-visual-tags">
        <span>{fuelType || 'N/A'}</span>
        {!compact ? <span>{launchTag || 'LIVE'}</span> : null}
      </div>
    </div>
  )
}

export default CarVisualCard
