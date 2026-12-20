import { useEffect, useMemo, useState } from 'react'
import { CheckIcon, InfoCircleIcon } from '../components/Icons'
import { WeatherStateCard } from '../components/WeatherStateCard'
import { useWeather } from '../context/WeatherContext'
import {
  ACTIVITY_OPTIONS,
  DEFAULT_PERSONALISATION_PREFERENCES,
  DURATION_OPTIONS,
  PREFERENCE_TOGGLE_DEFINITIONS,
  generatePersonalisedEquipment,
  loadPersonalisedChecklist,
  loadPreferences,
  resetPersonalisedChecklist,
  resetPreferences,
  savePersonalisedChecklist,
  savePreferences,
} from '../services/personalisationService'
import type {
  OutdoorActivityType,
  OutdoorDuration,
  PersonalisationPreferences,
} from '../types/personalisation'
import './PersonalisationPage.css'

/**
 * Screen 4 (Personalisation): Simple comfort preferences + activity context
 * combined with live weather metrics to generate a deduplicated, explainable
 * personal equipment checklist stored locally in the browser.
 */
export function PersonalisationPage() {
  const { location, weather, isLoading, error, refreshWeather, useSamplePreview } =
    useWeather()
  const [preferences, setPreferences] = useState<PersonalisationPreferences>(
    () => loadPreferences()
  )
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(
    () => loadPersonalisedChecklist()
  )

  useEffect(() => {
    savePreferences(preferences)
  }, [preferences])

  useEffect(() => {
    savePersonalisedChecklist(checkedMap)
  }, [checkedMap])

  const plan = useMemo(
    () => (weather ? generatePersonalisedEquipment(preferences, weather) : null),
    [preferences, weather]
  )

  const readyCount = plan
    ? plan.items.filter((item) => Boolean(checkedMap[item.id])).length
    : 0

  function togglePreference(
    key: keyof Pick<
      PersonalisationPreferences,
      | 'coldExtremities'
      | 'windAndColdSensitive'
      | 'drySkinCare'
      | 'sunsetVisibility'
      | 'icyFootingPrecaution'
    >
  ) {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }))
  }

  function selectActivity(activityType: OutdoorActivityType) {
    setPreferences((prev) => ({ ...prev, activityType }))
  }

  function selectDuration(outdoorDuration: OutdoorDuration) {
    setPreferences((prev) => ({ ...prev, outdoorDuration }))
  }

  function toggleEquipmentItem(id: string) {
    setCheckedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }))
  }

  function handleReset() {
    const defaults = resetPreferences()
    const clearedChecklist = resetPersonalisedChecklist()
    setPreferences(defaults)
    setCheckedMap(clearedChecklist)
  }

  const isDefaultState =
    JSON.stringify(preferences) ===
      JSON.stringify(DEFAULT_PERSONALISATION_PREFERENCES) &&
    Object.keys(checkedMap).length === 0

  return (
    <div className="ww-personalisation">
      <header className="ww-page-header">
        <span className="ww-eyebrow">Tailored Gear</span>
        <div className="ww-pers-title-row">
          <h1 className="ww-page-title">Personalisation</h1>
          <button
            type="button"
            className="ww-reset-btn"
            onClick={handleReset}
            disabled={isDefaultState}
          >
            Reset
          </button>
        </div>
        <p className="ww-page-subtitle">
          Combine your comfort preferences with {location.name}&apos;s weather.
        </p>
      </header>

      {/* Preference Toggles */}
      <section className="ww-pers-section" aria-label="Comfort preferences">
        <div className="ww-pers-section-head">
          <h2 className="ww-pers-heading">Comfort preferences</h2>
          <span className="ww-pers-meta">Optional</span>
        </div>

        <div className="ww-pers-card">
          {PREFERENCE_TOGGLE_DEFINITIONS.map(({ key, title, description }) => {
            const active = preferences[key]
            return (
              <button
                key={key}
                type="button"
                role="switch"
                aria-checked={active}
                className="ww-toggle-row"
                onClick={() => togglePreference(key)}
              >
                <span className="ww-toggle-text">
                  <span className="ww-toggle-title">{title}</span>
                  <span className="ww-toggle-desc">{description}</span>
                </span>
                <span
                  className={`ww-switch${active ? ' ww-switch--on' : ''}`}
                  aria-hidden="true"
                >
                  <span className="ww-switch-thumb" />
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Activity & Duration selectors */}
      <section className="ww-pers-card ww-context-card" aria-label="Outdoor outing context">
        <div className="ww-chip-group">
          <span className="ww-chip-label">Typical outdoor activity</span>
          <div className="ww-chip-row" role="radiogroup" aria-label="Outdoor activity">
            {ACTIVITY_OPTIONS.map((opt) => {
              const selected = preferences.activityType === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`ww-chip${selected ? ' ww-chip--active' : ''}`}
                  onClick={() => selectActivity(opt.value)}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="ww-chip-group">
          <span className="ww-chip-label">Approximate time outdoors</span>
          <div className="ww-chip-row" role="radiogroup" aria-label="Time outdoors">
            {DURATION_OPTIONS.map((opt) => {
              const selected = preferences.outdoorDuration === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`ww-chip${selected ? ' ww-chip--active' : ''}`}
                  onClick={() => selectDuration(opt.value)}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Personalised Equipment Checklist */}
      {plan ? (
        <section className="ww-pers-section" aria-label="Personalised equipment checklist">
          <div className="ww-pers-section-head">
            <h2 className="ww-pers-heading">Personalised equipment</h2>
            <span className="ww-ready-pill tabular-nums">
              {readyCount} of {plan.items.length} ready
            </span>
          </div>

          <p className="ww-pers-summary">{plan.summaryNote}</p>

          <div className="ww-pers-card">
            {plan.items.map((item) => {
              const isChecked = Boolean(checkedMap[item.id])
              return (
                <button
                  key={item.id}
                  type="button"
                  role="checkbox"
                  aria-checked={isChecked}
                  className="ww-eq-row"
                  onClick={() => toggleEquipmentItem(item.id)}
                >
                  <span
                    className={`ww-checkbox${isChecked ? ' ww-checkbox--checked' : ''}`}
                    aria-hidden="true"
                  >
                    {isChecked && <CheckIcon className="ww-checkbox-tick" />}
                  </span>
                  <span className="ww-eq-body">
                    <span className="ww-eq-top">
                      <span className="ww-eq-title">{item.title}</span>
                      <span className={`ww-source-tag ww-source-tag--${item.source}`}>
                        {item.sourceBadge}
                      </span>
                    </span>
                    <span className="ww-eq-sub">{item.subtitle}</span>
                    <span className="ww-eq-reason">Why: {item.reason}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <WeatherStateCard
          locationName={location.name}
          isLoading={isLoading}
          error={error}
          onRetry={refreshWeather}
          onSamplePreview={useSamplePreview}
        />
      )}

      <footer className="ww-pers-footer">
        <InfoCircleIcon className="ww-pers-footer-icon" />
        <span>
          Saved only on this device for practical weather preparation — not medical advice.
        </span>
      </footer>
    </div>
  )
}
