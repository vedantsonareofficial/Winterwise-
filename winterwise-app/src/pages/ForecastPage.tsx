import { HourlyTemperatureChart } from '../components/HourlyTemperatureChart'
import { ClockIcon, SnowflakeIcon, SunsetIcon } from '../components/Icons'
import { WeatherStateCard } from '../components/WeatherStateCard'
import { useWeather } from '../context/WeatherContext'
import './ForecastPage.css'

/**
 * Screen 2 (Forecast): Hourly Feels-like vs Air-temperature chart
 * with warmest-hour callout and Rest of today summary rows.
 */
export function ForecastPage() {
  const {
    location,
    weather,
    isLoading,
    isRefreshing,
    error,
    refreshWeather,
    useSamplePreview,
  } = useWeather()

  if (!weather) {
    return (
      <div className="ww-forecast">
        <header className="ww-page-header">
          <span className="ww-eyebrow">{location.name}</span>
          <h1 className="ww-page-title">Forecast</h1>
          <p className="ww-page-subtitle">See when it feels warmest outside.</p>
        </header>
        <WeatherStateCard
          locationName={location.name}
          isLoading={isLoading}
          error={error}
          onRetry={refreshWeather}
          onSamplePreview={useSamplePreview}
        />
      </div>
    )
  }

  return (
    <div className="ww-forecast">
      <header className="ww-page-header">
        <span className="ww-eyebrow">{weather.dateEyebrow}</span>
        <h1 className="ww-page-title">Forecast</h1>
        <p className="ww-page-subtitle">See when it feels warmest outside.</p>
      </header>

      <section className="ww-card ww-chart-card" aria-label="Hourly temperature">
        <div className="ww-chart-header">
          <h2 className="ww-chart-title">
            Hourly temperature{isLoading || isRefreshing ? ' · Updating...' : ''}
          </h2>
          <span className="ww-chart-unit">°C</span>
        </div>

        <div className="ww-chart-legend">
          <div className="ww-legend-item">
            <span className="ww-legend-line ww-legend-line--solid" aria-hidden="true" />
            <span>Feels like</span>
          </div>
          <div className="ww-legend-item">
            <span className="ww-legend-line ww-legend-line--dashed" aria-hidden="true" />
            <span>Air temperature</span>
          </div>
        </div>

        <HourlyTemperatureChart data={weather.hourly} />

        <div className="ww-warmest-row">
          <ClockIcon className="ww-warmest-icon" />
          <p className="ww-warmest-text tabular-nums">
            <strong>{weather.warmestSummary.timeLabel}</strong> feels warmest at{' '}
            <strong>{weather.warmestSummary.feelsLikeC}°C</strong>
          </p>
        </div>
      </section>

      <section className="ww-rest-section" aria-label="Rest of today">
        <h2 className="ww-rest-heading">Rest of today</h2>

        <div className="ww-rest-card">
          {weather.restOfToday.map((item) => {
            const Icon = item.icon === 'snow' ? SnowflakeIcon : SunsetIcon
            return (
              <div key={item.id} className="ww-rest-row">
                <div className="ww-rest-left">
                  <Icon className="ww-rest-icon" />
                  <div>
                    <div className="ww-rest-title">{item.title}</div>
                    <div className="ww-rest-sub">{item.subtitle}</div>
                  </div>
                </div>
                <div className="ww-rest-value tabular-nums">{item.value}</div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
