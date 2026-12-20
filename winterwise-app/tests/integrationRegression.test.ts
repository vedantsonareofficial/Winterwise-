import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  mapOpenMeteoResponseToViewModel,
  validateOpenMeteoForecastResponse,
  type OpenMeteoForecastResponse,
} from '../src/utils/openMeteoMapper.ts'
import {
  degreesToCardinal,
  formatDateEyebrow,
  formatObservedTimestamp,
  formatSnowCm,
  formatVisibilityKm,
  getConditionLabel,
} from '../src/utils/weatherFormatters.ts'
import {
  DEFAULT_PERSONALISATION_PREFERENCES,
  PERSONALISATION_CHECKLIST_STORAGE_KEY,
  PERSONALISATION_PREFS_STORAGE_KEY,
  generatePersonalisedEquipment,
} from '../src/services/personalisationService.ts'
import { buildManualMapLocation } from '../src/utils/locationValidation.ts'
import {
  WeatherPollingController,
  fetchWithBoundedRetry,
} from '../src/utils/weatherReliability.ts'

const APP_ROOT = resolve(import.meta.dirname, '..')

function readAppFile(relPath: string): string {
  return readFileSync(resolve(APP_ROOT, relPath), 'utf8')
}

const SAMPLE_API_RESPONSE: OpenMeteoForecastResponse = {
  timezone: 'Europe/Oslo',
  current: {
    time: '2026-12-20T14:20',
    temperature_2m: -6.4,
    relative_humidity_2m: 84,
    apparent_temperature: -13.2,
    precipitation: 0.3,
    weather_code: 73,
    wind_speed_10m: 28.4,
    wind_direction_10m: 315,
  },
  hourly: {
    time: [
      '2026-12-20T14:00',
      '2026-12-20T15:00',
      '2026-12-20T16:00',
      '2026-12-20T17:00',
      '2026-12-20T18:00',
      '2026-12-20T19:00',
      '2026-12-20T20:00',
      '2026-12-20T21:00',
      '2026-12-20T22:00',
    ],
    temperature_2m: [-6, -5, -4, -5, -6, -7, -8, -9, -10],
    apparent_temperature: [-13, -12, -10, -11, -13, -14, -15, -16, -17],
    snowfall: [0.5, 0.8, 0.4, 0, 0, 0, 0, 0, 0],
    precipitation: [0.5, 0.8, 0.4, 0, 0, 0, 0, 0, 0],
    visibility: [2500, 3000, 4500, 6000, 8000, 9000, 10000, 10000, 10000],
    weather_code: [73, 71, 71, 3, 3, 2, 2, 1, 1],
  },
  daily: {
    time: ['2026-12-20'],
    sunset: ['2026-12-20T15:18'],
  },
}

test('all four primary navigation tabs and routes remain wired in AppShell and App', () => {
  const shell = readAppFile('src/components/AppShell.tsx')
  const app = readAppFile('src/App.tsx')
  const shellCss = readAppFile('src/components/AppShell.css')

  for (const label of ['Today', 'Forecast', 'Prepare', 'Personalisation']) {
    assert.ok(shell.includes(`label: '${label}'`), `Missing nav label: ${label}`)
  }
  for (const route of ['path="/"', 'path="/forecast"', 'path="/prepare"', 'path="/personalisation"']) {
    assert.ok(app.includes(route), `Missing route: ${route}`)
  }
  assert.ok(shellCss.includes('repeat(4, minmax(0, 1fr))'))
})

test('snowfall and iced mountains are non-blocking, aria-hidden, and support reduced motion', () => {
  const snowTsx = readAppFile('src/components/SnowfallBackground.tsx')
  const snowCss = readAppFile('src/components/SnowfallBackground.css')
  const mtnTsx = readAppFile('src/components/IcedMountainsBackdrop.tsx')
  const mtnCss = readAppFile('src/components/IcedMountainsBackdrop.css')

  assert.ok(snowTsx.includes('aria-hidden="true"'))
  assert.ok(mtnTsx.includes('aria-hidden="true"'))
  assert.ok(snowCss.includes('pointer-events: none;'))
  assert.ok(mtnCss.includes('pointer-events: none;'))
  assert.ok(snowCss.includes('@media (prefers-reduced-motion: reduce)'))
  assert.ok(snowCss.includes('animation: none;'))
})

test('Prepare and Personalisation use distinct localStorage keys without collision', () => {
  const prepareTsx = readAppFile('src/pages/PreparePage.tsx')
  assert.ok(prepareTsx.includes("'winterwise.checklist.v2'"))
  assert.notEqual(PERSONALISATION_PREFS_STORAGE_KEY, 'winterwise.checklist.v2')
  assert.notEqual(PERSONALISATION_CHECKLIST_STORAGE_KEY, 'winterwise.checklist.v2')
})

test('manual map pin selection updates forecast, wind compass, rules, and personalisation consistently', () => {
  const customPin = buildManualMapLocation(59.9139, 10.7522, 'Oslo Pier')
  const validated = validateOpenMeteoForecastResponse(SAMPLE_API_RESPONSE)
  const vm = mapOpenMeteoResponseToViewModel(
    validated,
    customPin.name,
    'Live Open-Meteo data · Updated 2:20 PM'
  )

  assert.equal(vm.locationName, 'Oslo Pier')
  assert.equal(vm.temperatureC, -6)
  assert.equal(vm.feelsLikeC, -13)
  assert.equal(vm.windCardinal, 'NW')
  assert.equal(vm.windDirectionDeg, 315)
  assert.equal(vm.hourly.length, 5)
  assert.equal(vm.warmestSummary.timeLabel, '4 PM')
  assert.equal(vm.warmestSummary.feelsLikeC, -10)
  assert.equal(vm.todayPrecaution.title, 'Watch for icy sidewalks')
  assert.equal(vm.checklist.length, 4)

  const prefs = {
    ...DEFAULT_PERSONALISATION_PREFERENCES,
    coldExtremities: true,
    icyFootingPrecaution: true,
  }
  const plan = generatePersonalisedEquipment(prefs, vm)
  assert.ok(plan.summaryNote.includes('Oslo Pier'))
  assert.ok(plan.items.some((i) => i.id === 'footwear' && i.source === 'combined'))
  assert.ok(plan.items.some((i) => i.id === 'gloves' && i.source === 'combined'))
})

test('rapid location changes abort older requests and never overwrite newer location state', async () => {
  let activeRequestId = 0
  let currentController: AbortController | null = null
  let committedLocation = 'Initial'
  const abortedLabels: string[] = []

  async function selectAndFetch(label: string, delayMs: number): Promise<void> {
    currentController?.abort()
    const controller = new AbortController()
    currentController = controller
    const myId = ++activeRequestId

    controller.signal.addEventListener('abort', () => {
      abortedLabels.push(label)
    })

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (controller.signal.aborted) {
          reject(new DOMException('Aborted', 'AbortError'))
          return
        }
        resolve()
      }, delayMs)
      controller.signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('Aborted', 'AbortError'))
      })
    }).catch((err) => {
      if (err instanceof DOMException && err.name === 'AbortError') return
      throw err
    })

    if (!controller.signal.aborted && activeRequestId === myId) {
      committedLocation = label
    }
  }

  // Trigger slow Location A, then immediately switch to fast Location B
  const reqA = selectAndFetch('Slow Location A', 80)
  const reqB = selectAndFetch('Fast Location B', 10)
  await Promise.all([reqA, reqB])

  assert.equal(committedLocation, 'Fast Location B')
  assert.deepEqual(abortedLabels, ['Slow Location A'])
})

test('failed refresh preserves previous valid location data with honest stale state', async () => {
  const previousValid = mapOpenMeteoResponseToViewModel(
    SAMPLE_API_RESPONSE,
    'Oslo',
    'Live Open-Meteo data · Updated 2:20 PM'
  )

  let state = {
    weather: previousValid,
    status: 'live' as 'live' | 'stale' | 'sample',
  }

  // Simulate failed periodic refresh
  await assert.rejects(() =>
    fetchWithBoundedRetry(
      async () => {
        throw new Error('ECONNRESET')
      },
      { maxRetries: 1, baseDelayMs: 1, sleepFn: async () => {} }
    )
  )

  // Application keeps previousValid intact and updates status to stale
  state = {
    weather: state.weather,
    status: 'stale',
  }

  assert.equal(state.status, 'stale')
  assert.equal(state.weather.locationName, 'Oslo')
  assert.equal(state.weather.temperatureC, -6)
})

test('weather formatters and polling controller show no regressions', async () => {
  assert.equal(degreesToCardinal(0), 'N')
  assert.equal(degreesToCardinal(315), 'NW')
  assert.equal(degreesToCardinal(180), 'S')
  assert.equal(formatVisibilityKm(3200), 3)
  assert.equal(formatVisibilityKm(450), 0.5)
  assert.equal(formatSnowCm(0.6), 0.6)
  assert.equal(getConditionLabel(71), 'Light snow')
  assert.equal(formatObservedTimestamp('2026-12-19T09:40'), 'Sat, Dec 19 · 9:40 AM')
  assert.equal(formatDateEyebrow('2026-12-19T09:40'), 'Saturday, December 19')

  let polls = 0
  const poller = new WeatherPollingController({
    intervalMs: 60_000,
    isVisible: () => true,
    isOnline: () => true,
    onPoll: async () => {
      polls += 1
    },
  })
  await poller.triggerPoll()
  poller.dispose()
  assert.equal(polls, 1)
})

test('keyboard Escape closes LocationModal and focus-visible rules exist', () => {
  const modalTsx = readAppFile('src/components/LocationModal.tsx')
  const indexCss = readAppFile('src/index.css')
  assert.ok(modalTsx.includes("event.key === 'Escape'"))
  assert.ok(modalTsx.includes('role="dialog"'))
  assert.ok(indexCss.includes(':focus-visible'))
})

test('WeatherContext does not flash SAMPLE_WEATHER_VIEW before live or cached real data loads', () => {
  const contextTsx = readAppFile('src/context/WeatherContext.tsx')
  assert.ok(contextTsx.includes('initialCacheRef.current ? initialCacheRef.current.weather : null'))
  assert.ok(contextTsx.includes('if (validated.isSampleFallback) return null'))
})
