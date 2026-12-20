import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_PERSONALISATION_PREFERENCES,
  PERSONALISATION_CHECKLIST_STORAGE_KEY,
  PERSONALISATION_PREFS_STORAGE_KEY,
  generatePersonalisedEquipment,
  loadPersonalisedChecklist,
  loadPreferences,
  parseStoredChecklistMap,
  parseStoredPreferences,
  resetPersonalisedChecklist,
  resetPreferences,
  savePersonalisedChecklist,
  savePreferences,
  type StorageLike,
} from '../src/services/personalisationService.ts'
import type { PersonalisationPreferences } from '../src/types/personalisation.ts'
import type { WeatherMetrics } from '../src/types/weather.ts'

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>()
  return {
    getItem(key: string) {
      return store.get(key) ?? null
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
    removeItem(key: string) {
      store.delete(key)
    },
  }
}

function makeMetrics(overrides: Partial<WeatherMetrics> = {}): WeatherMetrics {
  return {
    locationName: 'Minneapolis',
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
    hourly: [],
    warmestSummary: { timeLabel: '2 PM', feelsLikeC: -10 },
    restOfToday: [],
    ...overrides,
  }
}

test('empty/default preferences in mild weather returns baseline weather item without duplicates', () => {
  const mild = makeMetrics({
    temperatureC: 18,
    feelsLikeC: 18,
    condition: 'Clear sky',
    conditionCode: 0,
    windSpeedKmh: 8,
    snowNextHourCm: 0,
    visibilityKm: 12,
    humidityPct: 50,
  })
  const plan = generatePersonalisedEquipment(DEFAULT_PERSONALISATION_PREFERENCES, mild)
  assert.equal(plan.activePreferenceCount, 0)
  assert.equal(plan.items.length, 1)
  assert.equal(plan.items[0].id, 'baseline_comfort')
  assert.equal(plan.items[0].source, 'weather')
})

test('cold-hand and dry-skin preferences generate tailored items with clear reasons', () => {
  const cool = makeMetrics({
    temperatureC: 7,
    feelsLikeC: 5,
    condition: 'Partly cloudy',
    conditionCode: 2,
    windSpeedKmh: 12,
    snowNextHourCm: 0,
    visibilityKm: 12,
    humidityPct: 40,
  })
  const prefs: PersonalisationPreferences = {
    ...DEFAULT_PERSONALISATION_PREFERENCES,
    coldExtremities: true,
    drySkinCare: true,
  }
  const plan = generatePersonalisedEquipment(prefs, cool)
  const gloves = plan.items.find((i) => i.id === 'gloves')
  const skin = plan.items.find((i) => i.id === 'skin_care')
  assert.ok(gloves)
  assert.equal(gloves.source, 'preference')
  assert.ok(gloves.reason.includes('Cold hands/feet preference'))
  assert.ok(skin)
  assert.equal(skin.source, 'combined')
})

test('combining winter weather with matching preferences merges without duplicate IDs', () => {
  const icy = makeMetrics()
  const prefs: PersonalisationPreferences = {
    ...DEFAULT_PERSONALISATION_PREFERENCES,
    coldExtremities: true,
    windAndColdSensitive: true,
    icyFootingPrecaution: true,
    sunsetVisibility: true,
    activityType: 'cycling',
    outdoorDuration: '45_to_90m',
  }
  const plan = generatePersonalisedEquipment(prefs, icy)
  const ids = plan.items.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length)

  const footwear = plan.items.find((item) => item.id === 'footwear')
  const gloves = plan.items.find((item) => item.id === 'gloves')
  const outerwear = plan.items.find((item) => item.id === 'outerwear')
  const visibility = plan.items.find((item) => item.id === 'visibility')
  const riding = plan.items.find((item) => item.id === 'riding_eye_neck')

  assert.equal(footwear?.source, 'combined')
  assert.equal(gloves?.source, 'combined')
  assert.equal(outerwear?.source, 'combined')
  assert.equal(visibility?.source, 'combined')
  assert.ok(riding)
})

test('recommendations dynamically update when weather changes for the same preferences', () => {
  const prefs: PersonalisationPreferences = {
    ...DEFAULT_PERSONALISATION_PREFERENCES,
    icyFootingPrecaution: true,
    windAndColdSensitive: true,
  }
  const winterPlan = generatePersonalisedEquipment(prefs, makeMetrics())
  const warmPlan = generatePersonalisedEquipment(
    prefs,
    makeMetrics({
      temperatureC: 16,
      feelsLikeC: 16,
      condition: 'Clear sky',
      conditionCode: 0,
      windSpeedKmh: 8,
      snowNextHourCm: 0,
      visibilityKm: 15,
      humidityPct: 50,
    })
  )

  assert.ok(winterPlan.items.some((i) => i.id === 'footwear' && i.source === 'combined'))
  assert.ok(!warmPlan.items.some((i) => i.id === 'footwear'))
})

test('persistence round-trip and reset restore defaults cleanly', () => {
  const storage = createMemoryStorage()
  const customPrefs: PersonalisationPreferences = {
    version: 1,
    coldExtremities: true,
    windAndColdSensitive: false,
    drySkinCare: true,
    sunsetVisibility: true,
    icyFootingPrecaution: false,
    activityType: 'two_wheeler',
    outdoorDuration: 'over_90m',
  }

  savePreferences(customPrefs, storage)
  savePersonalisedChecklist({ gloves: true, skin_care: false }, storage)

  assert.deepEqual(loadPreferences(storage), customPrefs)
  assert.deepEqual(loadPersonalisedChecklist(storage), {
    gloves: true,
    skin_care: false,
  })

  const resetPrefs = resetPreferences(storage)
  const resetCheck = resetPersonalisedChecklist(storage)
  assert.deepEqual(resetPrefs, DEFAULT_PERSONALISATION_PREFERENCES)
  assert.deepEqual(resetCheck, {})
  assert.equal(storage.getItem(PERSONALISATION_PREFS_STORAGE_KEY), null)
  assert.equal(storage.getItem(PERSONALISATION_CHECKLIST_STORAGE_KEY), null)
})

test('invalid, malformed, or older stored data is handled safely without throwing', () => {
  assert.deepEqual(parseStoredPreferences(null), DEFAULT_PERSONALISATION_PREFERENCES)
  assert.deepEqual(parseStoredPreferences('{broken json'), DEFAULT_PERSONALISATION_PREFERENCES)
  assert.deepEqual(parseStoredPreferences('[]'), DEFAULT_PERSONALISATION_PREFERENCES)

  const partialOld = parseStoredPreferences(
    JSON.stringify({
      coldExtremities: true,
      drySkinCare: 'not-a-boolean',
      activityType: 'snowboarding-unknown',
      outdoorDuration: 999,
    })
  )
  assert.deepEqual(partialOld, {
    ...DEFAULT_PERSONALISATION_PREFERENCES,
    coldExtremities: true,
  })

  assert.deepEqual(parseStoredChecklistMap('{bad'), {})
  assert.deepEqual(
    parseStoredChecklistMap(JSON.stringify({ gloves: true, bad: 'yes', num: 1 })),
    { gloves: true }
  )
})
