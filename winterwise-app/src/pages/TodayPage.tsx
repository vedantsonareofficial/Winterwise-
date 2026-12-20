import { Link } from 'react-router-dom'
import {
  AlertTriangleIcon,
  ChevronRightIcon,
  DropletIcon,
  EyeIcon,
  InfoCircleIcon,
  RefreshIcon,
  SnowflakeIcon,
  SunsetIcon,
  WindIcon,
} from '../components/Icons'
import { WeatherStateCard } from '../components/WeatherStateCard'
import { WindCompass } from '../components/WindCompass'
import { useWeather } from '../context/WeatherContext'
import type { WeatherDataStatus } from '../utils/weatherReliability'
import './TodayPage.css'

function getStatusDisplay(
  status: WeatherDataStatus,
  sourceLabel: string,
  lastUpdatedLabel: string | null,
  isRefreshing: boolean
): { badge: string; tone: 'live' | 'warn' | 'muted'; text: string } {
  if (status === 'live') {
    return {
      badge: isRefreshing ? 'Refreshing' : 'Live',
      tone: 'live',
      text: sourceLabel,
    }
  }
  if (status === 'stale') {
    return {
      badge: isRefreshing ? 'Updating' : 'Stale',
      tone: isRefreshing ? 'muted' : 'warn',
      text: lastUpdatedLabel
        ? `Previous live data · Updated ${lastUpdatedLabel}`
        : 'Previous live data · Refreshing',
    }
  }
  if (status === 'offline') {
    return {
      badge: 'Offline',
      tone: 'warn',
      text: lastUpdatedLabel
        ? `Offline · Last updated ${lastUpdatedLabel}`
        : 'Offline · Sample preview',
    }
  }
  if (status === 'loading') {
    return {
      badge: 'Loading',
      tone: 'muted',
      text: sourceLabel,
    }
  }
  if (status === 'error' || status === 'sample') {
    return {
      badge: 'Sample',
      tone: 'warn',
      text: sourceLabel,
    }
  }
  return { badge: 'Sample', tone: 'muted', text: sourceLabel }
}

/**
 * Screen 1 (Today): Current conditions hero card with wind compass,
 * icy sidewalk precaution banner, 2x2 At a glance metrics, and honest status/refresh footer.
 */
export function TodayPage() {
  const {
    location,
    weather,
    status,
    isLoading,
    isRefreshing,
    error,
    lastUpdatedLabel,
    refreshWeather,
    useSamplePreview,
  } = useWeather()

  if (!weather) {
    return (
      <div className="ww-today">
        <div className="ww-section-head">
          <span className="ww-eyebrow">Current Conditions</span>
          <span className="ww-meta-time">
            {isLoading ? 'Loading...' : 'Unavailable'}
          </span>
        </div>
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

  const statusInfo = getStatusDisplay(
    status,
    weather.sourceLabel,
    lastUpdatedLabel,
    isRefreshing
  )

  const metrics = [
    {
      id: 'snow',
      label: 'Snow next hour',
      value: `${weather.snowNextHourCm} cm`,
      icon: SnowflakeIcon,
    },
    {
      id: 'visibility',
      label: 'Visibility',
      value: `${weather.visibilityKm} km`,
      icon: EyeIcon,
    },
    {
      id: 'humidity',
      label: 'Humidity',
      value: `${weather.humidityPct}%`,
      icon: DropletIcon,
    },
    {
      id: 'sunset',
      label: 'Sunset',
      value: weather.sunsetTime,
      icon: SunsetIcon,
    },
  ]

  return (
    <div className="ww-today">
      <div className="ww-section-head">
        <span className="ww-eyebrow">Current Conditions</span>
        <span className="ww-meta-time">
          {isLoading
            ? 'Updating...'
            : isRefreshing
              ? `${weather.observedAtLabel} · Syncing`
              : weather.observedAtLabel}
        </span>
      </div>

      {error && (
        <div className="ww-error-banner" role="status">
          <span>{error}</span>
          <button
            type="button"
            className="ww-retry-btn"
            onClick={refreshWeather}
            disabled={isLoading || isRefreshing}
          >
            Retry
          </button>
        </div>
      )}

      {/* Hero weather card with atmospheric snow-particle field and wind compass */}
      <section
        className={`ww-hero-card${isLoading ? ' ww-hero-card--loading' : ''}`}
        aria-label="Current weather"
      >
        <div className="ww-hero-snow" aria-hidden="true" />
        <div className="ww-hero-main">
          <div className="ww-hero-left">
            <div className="ww-hero-temp tabular-nums">{weather.temperatureC}°</div>
            <div className="ww-hero-condition">{weather.condition}</div>
            <div className="ww-hero-feels tabular-nums">
              Feels like {weather.feelsLikeC}°C
            </div>
          </div>

          <WindCompass
            directionDeg={weather.windDirectionDeg}
            cardinal={weather.windCardinal}
          />
        </div>

        <div className="ww-hero-footer">
          <div className="ww-hero-wind-label">
            <WindIcon className="ww-hero-wind-icon" />
            <span>{weather.windCardinal} wind</span>
          </div>
          <span className="ww-hero-wind-speed tabular-nums">
            {weather.windSpeedKmh} km/h
          </span>
        </div>
      </section>

      {/* Priority precaution link banner */}
      <Link
        to="/prepare"
        className={`ww-precaution-banner${
          weather.todayPrecaution.severity === 'low'
            ? ' ww-precaution-banner--calm'
            : ''
        }`}
      >
        <div className="ww-precaution-top">
          <div className="ww-precaution-title-wrap">
            <AlertTriangleIcon className="ww-precaution-icon" />
            <span className="ww-precaution-title">{weather.todayPrecaution.title}</span>
          </div>
          <ChevronRightIcon className="ww-precaution-chevron" />
        </div>
        <p className="ww-precaution-copy">{weather.todayPrecaution.summary}</p>
      </Link>

      {/* 2x2 At a glance metrics */}
      <section className="ww-glance-section" aria-label="At a glance local conditions">
        <div className="ww-glance-head">
          <h2 className="ww-glance-title">At a glance</h2>
          <span className="ww-glance-subtitle">Local conditions</span>
        </div>

        <div className="ww-glance-grid">
          {metrics.map(({ id, label, value, icon: Icon }) => (
            <div key={id} className="ww-metric-tile">
              <div className="ww-metric-label-row">
                <Icon className="ww-metric-icon" />
                <span className="ww-metric-label">{label}</span>
              </div>
              <div className="ww-metric-value tabular-nums">{value}</div>
            </div>
          ))}
        </div>
      </section>

      <footer className="ww-source-footer">
        <div className="ww-source-note">
          <InfoCircleIcon className="ww-source-icon" />
          <span className={`ww-status-pill ww-status-pill--${statusInfo.tone}`}>
            {statusInfo.badge}
          </span>
          <span className="ww-source-text">{statusInfo.text}</span>
        </div>

        <button
          type="button"
          className="ww-refresh-btn"
          onClick={refreshWeather}
          disabled={isLoading || isRefreshing}
          aria-label="Refresh weather now"
          title="Refresh weather now"
        >
          <RefreshIcon
            className={`ww-refresh-icon${
              isLoading || isRefreshing ? ' ww-refresh-icon--spin' : ''
            }`}
          />
        </button>
      </footer>
    </div>
  )
}
