import { useEffect, useState } from 'react'
import {
  AlertTriangleIcon,
  CheckIcon,
  InfoCircleIcon,
} from '../components/Icons'
import { WeatherStateCard } from '../components/WeatherStateCard'
import { useWeather } from '../context/WeatherContext'
import './PreparePage.css'

const CHECKLIST_STORAGE_KEY = 'winterwise.checklist.v2'

function loadChecklistOverrides(): Record<string, boolean> {
  try {
    const saved = window.localStorage.getItem(CHECKLIST_STORAGE_KEY)
    if (!saved) return {}
    const parsed = JSON.parse(saved) as Record<string, unknown>
    const clean: Record<string, boolean> = {}
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'boolean') {
        clean[key] = val
      }
    }
    return clean
  } catch {
    return {}
  }
}

/**
 * Screen 3 (Prepare): Priority precaution banner, interactive Outdoor checklist
 * with live readiness badge, cold-exposure safety tip, and expandable rule transparency panel.
 */
export function PreparePage() {
  const { location, weather, isLoading, error, refreshWeather, useSamplePreview } =
    useWeather()
  const [overrides, setOverrides] = useState<Record<string, boolean>>(
    loadChecklistOverrides
  )
  const [showRules, setShowRules] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(overrides))
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [overrides])

  if (!weather) {
    return (
      <div className="ww-prepare">
        <header className="ww-page-header">
          <span className="ww-eyebrow">Before You Go</span>
          <h1 className="ww-page-title">Prepare</h1>
          <p className="ww-page-subtitle">What to wear and watch for today.</p>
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

  function isItemChecked(id: string, defaultChecked: boolean): boolean {
    return overrides[id] ?? defaultChecked
  }

  const readyCount = weather.checklist.filter((item) =>
    isItemChecked(item.id, item.defaultChecked)
  ).length

  function toggleItem(id: string, currentChecked: boolean) {
    setOverrides((prev) => ({
      ...prev,
      [id]: !currentChecked,
    }))
  }

  const isCalm = weather.preparePrecaution.severity === 'low'

  return (
    <div className="ww-prepare">
      <header className="ww-page-header">
        <span className="ww-eyebrow">Before You Go</span>
        <h1 className="ww-page-title">Prepare</h1>
        <p className="ww-page-subtitle">What to wear and watch for today.</p>
      </header>

      <section
        className={`ww-priority-card${isCalm ? ' ww-priority-card--calm' : ''}`}
        aria-label="Priority precaution"
      >
        <div className="ww-priority-eyebrow">
          <AlertTriangleIcon className="ww-priority-icon" />
          <span>Priority Precaution</span>
        </div>
        <h2 className="ww-priority-title">{weather.preparePrecaution.title}</h2>
        <p className="ww-priority-copy">{weather.preparePrecaution.summary}</p>
      </section>

      <section className="ww-checklist-section" aria-label="Outdoor checklist">
        <div className="ww-checklist-head">
          <h2 className="ww-checklist-heading">Outdoor checklist</h2>
          <span className="ww-ready-pill tabular-nums">
            {readyCount} of {weather.checklist.length} ready
          </span>
        </div>

        <div className="ww-checklist-card">
          {weather.checklist.map((item) => {
            const isChecked = isItemChecked(item.id, item.defaultChecked)
            return (
              <button
                key={item.id}
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                className="ww-check-row"
                onClick={() => toggleItem(item.id, isChecked)}
              >
                <span
                  className={`ww-checkbox${isChecked ? ' ww-checkbox--checked' : ''}`}
                  aria-hidden="true"
                >
                  {isChecked && <CheckIcon className="ww-checkbox-tick" />}
                </span>
                <span className="ww-check-text">
                  <span className="ww-check-title">{item.title}</span>
                  <span className="ww-check-sub">{item.subtitle}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <footer className="ww-safety-footer">
        <div className="ww-safety-note">
          <InfoCircleIcon className="ww-safety-icon" />
          <span>{weather.prepareTip}</span>
        </div>

        <button
          type="button"
          className="ww-rules-toggle"
          aria-expanded={showRules}
          onClick={() => setShowRules((open) => !open)}
        >
          {showRules ? 'Hide rule logic' : `Why these? (${weather.triggeredRules.length})`}
        </button>
      </footer>

      {showRules && (
        <section className="ww-rules-panel" aria-label="Transparent recommendation rules">
          <div className="ww-rules-head">
            <span className="ww-eyebrow">Rule Engine Transparency</span>
            <span className="ww-rules-badge">Deterministic</span>
          </div>

          <p className="ww-rules-summary">{weather.preparePrecaution.reasoning}</p>

          <div className="ww-rules-list">
            {weather.triggeredRules.map((rule) => (
              <div key={rule.id} className="ww-rule-item">
                <div className="ww-rule-top">
                  <span className="ww-rule-label">{rule.label}</span>
                  <span className={`ww-rule-sev ww-rule-sev--${rule.severity}`}>
                    {rule.severity}
                  </span>
                </div>
                <div className="ww-rule-meta">Threshold: {rule.condition}</div>
                <div className="ww-rule-meta">Observed: {rule.observed}</div>
              </div>
            ))}
          </div>

          <div className="ww-rules-checklist">
            <div className="ww-rules-subhead">Checklist triggers</div>
            {weather.checklist.map((item) => (
              <div key={item.id} className="ww-rule-check-line">
                <strong>{item.title}:</strong> {item.reason ?? item.subtitle}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
