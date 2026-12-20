import './WeatherStateCard.css'

interface WeatherStateCardProps {
  locationName: string
  isLoading: boolean
  error: string | null
  onRetry: () => void
  onSamplePreview?: () => void
}

/**
 * Honest Stitch-styled loading skeleton and error/offline fallback when
 * no live or cached weather data exists yet (prevents flashing dummy numbers).
 */
export function WeatherStateCard({
  locationName,
  isLoading,
  error,
  onRetry,
  onSamplePreview,
}: WeatherStateCardProps) {
  if (isLoading) {
    return (
      <section
        className="ww-state-card ww-state-card--loading"
        aria-busy="true"
        aria-label={`Loading live weather for ${locationName}`}
      >
        <div className="ww-skeleton ww-skeleton--sm" />
        <div className="ww-skeleton ww-skeleton--lg" />
        <div className="ww-skeleton ww-skeleton--md" />
        <p className="ww-state-note">
          Fetching live weather for {locationName}...
        </p>
      </section>
    )
  }

  return (
    <section className="ww-state-card" role="status">
      <h2 className="ww-state-title">Weather unavailable for {locationName}</h2>
      <p className="ww-state-note">
        {error ?? 'Could not load live weather data right now.'}
      </p>
      <div className="ww-state-actions">
        <button type="button" className="ww-state-btn ww-state-btn--primary" onClick={onRetry}>
          Retry live fetch
        </button>
        {onSamplePreview && (
          <button
            type="button"
            className="ww-state-btn ww-state-btn--ghost"
            onClick={onSamplePreview}
          >
            Load sample preview
          </button>
        )}
      </div>
    </section>
  )
}
