import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateEnvironmentalRecommendations } from '../src/services/recommendationService.ts'
import type { WeatherMetrics } from '../src/types/weather.ts'

function makeMetrics(overrides: Partial<WeatherMetrics> = {}): WeatherMetrics {
  return {
    locationName: 'Test City',
    observedAtLabel: 'Sat, Dec 19 · 9:40 AM',
    dateEyebrow: 'Saturday, December 19',
    temperatureC: -8,
    condition: 'Light snow',
    conditionCode: 71,
    feelsLikeC: -15,
    windCardinal: 'NW',
    windDirectionDeg: 315,
    windSpeedKmh: 24,
    snowNextHourCm: 1,
    visibilityKm: 3,
    humidityPct: 83,
    sunsetTime: '4:33 PM',
    hourly: [
      {
        timeIso: '2026-12-19T10:00',
        timeLabel: '10 AM',
        airTemp: -8,
        feelsLike: -15,
        snowfallCm: 1,
        precipitationMm: 1,
        visibilityKm: 3,
        weatherCode: 71,
      },
    ],
    warmestSummary: {
      timeLabel: '2 PM',
      feelsLikeC: -10,
    },
    restOfToday: [],
    ...overrides,
  }
}

test('icy snowy winter triggers icy sidewalks precaution and Stitch 4-item checklist', () => {
  const advice = evaluateEnvironmentalRecommendations(makeMetrics())
  assert.equal(advice.todayPrecaution.title, 'Watch for icy sidewalks')
  assert.equal(advice.preparePrecaution.title, 'Watch for ice')
  assert.equal(advice.todayPrecaution.severity, 'high')
  assert.deepEqual(
    advice.checklist.map((item) => item.title),
    [
      'Boots with good grip',
      'Warm layers',
      'Gloves, hat and scarf',
      'Bright or reflective gear',
    ]
  )
  assert.ok(advice.triggeredRules.some((r) => r.id === 'ice-surface'))
})

test('extreme cold triggers frostbite warning and thermal layers', () => {
  const advice = evaluateEnvironmentalRecommendations(
    makeMetrics({
      temperatureC: -22,
      feelsLikeC: -31,
      condition: 'Clear sky',
      conditionCode: 0,
      snowNextHourCm: 0,
      visibilityKm: 10,
      humidityPct: 55,
      hourly: [],
    })
  )
  assert.equal(advice.todayPrecaution.title, 'Extreme cold warning')
  assert.equal(advice.todayPrecaution.severity, 'high')
  assert.equal(advice.checklist[1].title, 'Insulated thermal layers')
  assert.ok(advice.triggeredRules.some((r) => r.id === 'extreme-cold'))
})

test('strong wind on cool dry day triggers wind advisory', () => {
  const advice = evaluateEnvironmentalRecommendations(
    makeMetrics({
      temperatureC: 5,
      feelsLikeC: 0,
      condition: 'Partly cloudy',
      conditionCode: 2,
      windSpeedKmh: 38,
      snowNextHourCm: 0,
      visibilityKm: 10,
      humidityPct: 60,
      hourly: [],
    })
  )
  assert.equal(advice.todayPrecaution.title, 'Strong wind advisory')
  assert.equal(advice.todayPrecaution.severity, 'medium')
  assert.ok(advice.triggeredRules.some((r) => r.id === 'strong-wind'))
})

test('mild clear weather avoids false ice or snow warnings', () => {
  const advice = evaluateEnvironmentalRecommendations(
    makeMetrics({
      temperatureC: 18,
      feelsLikeC: 18,
      condition: 'Clear sky',
      conditionCode: 0,
      windSpeedKmh: 8,
      snowNextHourCm: 0,
      visibilityKm: 15,
      humidityPct: 45,
      hourly: [],
    })
  )
  assert.equal(advice.todayPrecaution.title, 'Clear outdoor conditions')
  assert.equal(advice.todayPrecaution.severity, 'low')
  assert.equal(advice.checklist[0].title, 'Comfortable walking shoes')
  assert.equal(advice.triggeredRules[0].id, 'mild-conditions')
})
