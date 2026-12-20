import test from 'node:test'
import assert from 'node:assert/strict'
import {
  WeatherHttpError,
  WeatherPollingController,
  computeBackoffDelayMs,
  fetchWithBoundedRetry,
  formatLocalClockTime,
  parseRetryAfterHeader,
} from '../src/utils/weatherReliability.ts'
import {
  validateOpenMeteoForecastResponse,
  validateWeatherViewModel,
} from '../src/utils/openMeteoMapper.ts'

test('WeatherPollingController skips overlapping polls and pauses when hidden or offline', async () => {
  let visible = true
  let online = true
  let currentNow = 100_000
  let pollCount = 0
  let releasePoll!: () => void

  const controller = new WeatherPollingController({
    intervalMs: 60_000,
    isVisible: () => visible,
    isOnline: () => online,
    now: () => currentNow,
    onPoll: () => {
      pollCount += 1
      return new Promise<void>((resolve) => {
        releasePoll = resolve
      })
    },
  })

  try {
    // Start a poll and verify a concurrent second poll is blocked
    const first = controller.triggerPoll()
    const second = await controller.triggerPoll()
    assert.equal(second, false)
    assert.equal(pollCount, 1)
    assert.equal(controller.isRunning(), true)

    releasePoll()
    assert.equal(await first, true)
    controller.markSuccess()

    // Hidden document suppresses polling
    visible = false
    controller.handleVisibilityChange()
    assert.equal(await controller.triggerPoll(), false)
    assert.equal(pollCount, 1)

    // Returning to visible before 60s elapses schedules without immediate poll
    currentNow += 20_000
    visible = true
    controller.handleVisibilityChange()
    assert.equal(pollCount, 1)

    // Offline blocks polling
    online = false
    controller.handleOnlineChange()
    assert.equal(await controller.triggerPoll(), false)
  } finally {
    controller.dispose()
  }
})

test('WeatherPollingController refreshes immediately on visibility return if >= 60s elapsed', async () => {
  let visible = true
  let currentNow = 200_000
  let pollCount = 0

  const controller = new WeatherPollingController({
    intervalMs: 60_000,
    isVisible: () => visible,
    isOnline: () => true,
    now: () => currentNow,
    onPoll: async () => {
      pollCount += 1
    },
  })

  try {
    await controller.triggerPoll()
    controller.markSuccess()
    assert.equal(pollCount, 1)

    visible = false
    controller.handleVisibilityChange()

    // Advance 65 seconds while hidden, then become visible again
    currentNow += 65_000
    visible = true
    controller.handleVisibilityChange()
    await new Promise((r) => setTimeout(r, 15))
    assert.equal(pollCount, 2)
  } finally {
    controller.dispose()
  }
})

test('fetchWithBoundedRetry retries transient 5xx with exponential backoff and stops at maxRetries', async () => {
  let attempts = 0
  const delays: number[] = []

  const result = await fetchWithBoundedRetry(
    async () => {
      attempts += 1
      if (attempts < 3) {
        throw new WeatherHttpError(503, 'Temporary outage')
      }
      return 'ok'
    },
    {
      maxRetries: 2,
      baseDelayMs: 100,
      sleepFn: async (ms) => {
        delays.push(ms)
      },
    }
  )

  assert.equal(result, 'ok')
  assert.equal(attempts, 3)
  assert.deepEqual(delays, [100, 200])
})

test('fetchWithBoundedRetry does not retry HTTP 400 or aborted requests, and avoids aggressive 429 loops', async () => {
  let badReqAttempts = 0
  await assert.rejects(
    () =>
      fetchWithBoundedRetry(
        async () => {
          badReqAttempts += 1
          throw new WeatherHttpError(400, 'Bad coordinates')
        },
        { maxRetries: 2, sleepFn: async () => {} }
      ),
    WeatherHttpError
  )
  assert.equal(badReqAttempts, 1)

  const controller = new AbortController()
  controller.abort()
  let abortAttempts = 0
  await assert.rejects(
    () =>
      fetchWithBoundedRetry(
        async () => {
          abortAttempts += 1
          return 'never'
        },
        { signal: controller.signal }
      ),
    /Aborted/
  )
  assert.equal(abortAttempts, 0)

  // HTTP 429 with long Retry-After does not retry aggressively
  let rateAttempts = 0
  await assert.rejects(
    () =>
      fetchWithBoundedRetry(
        async () => {
          rateAttempts += 1
          throw new WeatherHttpError(429, 'Rate limited', 60_000)
        },
        { maxRetries: 2, sleepFn: async () => {} }
      ),
    WeatherHttpError
  )
  assert.equal(rateAttempts, 1)
})

test('computeBackoffDelayMs, parseRetryAfterHeader, and formatLocalClockTime behave deterministically', () => {
  assert.equal(parseRetryAfterHeader('30'), 30_000)
  assert.equal(parseRetryAfterHeader(''), null)
  assert.equal(computeBackoffDelayMs(0, null, 1000), 1000)
  assert.equal(computeBackoffDelayMs(1, 5000, 1000), 5000)
  assert.equal(formatLocalClockTime(new Date(2026, 11, 19, 0, 5)), '12:05 AM')
  assert.equal(formatLocalClockTime(new Date(2026, 11, 19, 14, 30)), '2:30 PM')
})

test('payload validators reject empty, malformed, and missing-field responses', () => {
  assert.throws(() => validateOpenMeteoForecastResponse(null))
  assert.throws(() => validateOpenMeteoForecastResponse({}))
  assert.throws(() =>
    validateOpenMeteoForecastResponse({
      current: { time: '2026-12-19T10:00' },
      hourly: { time: [] },
      daily: { sunset: [] },
    })
  )

  assert.throws(() => validateWeatherViewModel(null))
  assert.throws(() => validateWeatherViewModel({ locationName: 'Test' }))
})
