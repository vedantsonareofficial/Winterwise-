import test from 'node:test'
import assert from 'node:assert/strict'
import { handler } from '../src/handler.ts'

const SAMPLE_OPEN_METEO_PAYLOAD = {
  timezone: 'America/Chicago',
  current: {
    time: '2026-12-19T09:40',
    temperature_2m: -8.2,
    relative_humidity_2m: 83,
    apparent_temperature: -14.8,
    precipitation: 0.4,
    weather_code: 71,
    wind_speed_10m: 24.1,
    wind_direction_10m: 315,
  },
  hourly: {
    time: [
      '2026-12-19T09:00',
      '2026-12-19T10:00',
      '2026-12-19T11:00',
      '2026-12-19T12:00',
      '2026-12-19T13:00',
      '2026-12-19T14:00',
      '2026-12-19T15:00',
      '2026-12-19T16:00',
      '2026-12-19T17:00',
    ],
    temperature_2m: [-8, -10, -8, -7, -6.5, -6, -6.5, -7, -8],
    apparent_temperature: [-15, -15, -13, -12, -11, -10, -11, -12, -14],
    snowfall: [0.5, 1, 0.5, 0.2, 0, 0, 0, 0, 0],
    precipitation: [0.5, 1, 0.5, 0.2, 0, 0, 0, 0, 0],
    visibility: [3000, 3000, 4000, 5000, 7000, 8000, 9000, 10000, 10000],
    weather_code: [71, 71, 71, 71, 3, 3, 2, 2, 1],
  },
  daily: {
    time: ['2026-12-19'],
    sunset: ['2026-12-19T16:33'],
  },
}

test('OPTIONS preflight returns 204 with CORS headers', async () => {
  const res = await handler({
    requestContext: { http: { method: 'OPTIONS', path: '/weather' } },
  })
  assert.equal(res.statusCode, 204)
  assert.equal(res.headers['Access-Control-Allow-Origin'], '*')
})

test('GET /health returns ok status', async () => {
  const res = await handler({
    requestContext: { http: { method: 'GET', path: '/health' } },
  })
  assert.equal(res.statusCode, 200)
  const body = JSON.parse(res.body)
  assert.equal(body.ok, true)
  assert.equal(body.runtime, 'aws-lambda')
})

test('GET /weather rejects invalid coordinates with 400', async () => {
  const res = await handler({
    requestContext: { http: { method: 'GET', path: '/weather' } },
    queryStringParameters: { lat: '999', lon: '-93.265' },
  })
  assert.equal(res.statusCode, 400)
})

test('GET /weather maps Open-Meteo data and runs transparent rules', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify(SAMPLE_OPEN_METEO_PAYLOAD), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  try {
    const res = await handler({
      requestContext: { http: { method: 'GET', path: '/weather' } },
      queryStringParameters: {
        lat: '44.9778',
        lon: '-93.265',
        name: 'Minneapolis',
      },
    })

    assert.equal(res.statusCode, 200)
    const body = JSON.parse(res.body)
    assert.equal(body.locationName, 'Minneapolis')
    assert.equal(body.temperatureC, -8)
    assert.equal(body.feelsLikeC, -15)
    assert.equal(body.windCardinal, 'NW')
    assert.equal(body.snowNextHourCm, 1)
    assert.equal(body.visibilityKm, 3)
    assert.equal(body.sunsetTime, '4:33 PM')
    assert.equal(body.todayPrecaution.title, 'Watch for icy sidewalks')
    assert.equal(body.sourceLabel, 'AWS Lambda + Open-Meteo · All times local')
    assert.ok(Array.isArray(body.triggeredRules) && body.triggeredRules.length >= 1)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('GET /locations proxies geocoding results', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        results: [
          {
            id: 5037649,
            name: 'Minneapolis',
            latitude: 44.97997,
            longitude: -93.26384,
            country: 'United States',
            admin1: 'Minnesota',
            timezone: 'America/Chicago',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )

  try {
    const res = await handler({
      requestContext: { http: { method: 'GET', path: '/locations' } },
      queryStringParameters: { q: 'Minneapolis' },
    })
    assert.equal(res.statusCode, 200)
    const body = JSON.parse(res.body)
    assert.equal(body.results.length, 1)
    assert.equal(body.results[0].name, 'Minneapolis')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('unknown route returns 404', async () => {
  const res = await handler({
    requestContext: { http: { method: 'GET', path: '/unknown' } },
  })
  assert.equal(res.statusCode, 404)
})

test('GET /weather rejects empty lat/lon strings with 400 instead of defaulting to 0,0', async () => {
  const res = await handler({
    requestContext: { http: { method: 'GET', path: '/weather' } },
    queryStringParameters: { lat: '', lon: '' },
  })
  assert.equal(res.statusCode, 400)
})

test('GET /weather forwards upstream 429 rate limit with Retry-After', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response('Too Many Requests', {
      status: 429,
      headers: { 'Retry-After': '60' },
    })

  try {
    const res = await handler({
      requestContext: { http: { method: 'GET', path: '/weather' } },
      queryStringParameters: { lat: '44.9778', lon: '-93.265' },
    })
    assert.equal(res.statusCode, 429)
    assert.equal(res.headers['Retry-After'], '60')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('GET /weather returns 502 on malformed or incomplete upstream JSON', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ unexpected: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  try {
    const res = await handler({
      requestContext: { http: { method: 'GET', path: '/weather' } },
      queryStringParameters: { lat: '44.9778', lon: '-93.265' },
    })
    assert.equal(res.statusCode, 502)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('GET /weather returns 504 when upstream times out', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    throw new DOMException('Timed out', 'TimeoutError')
  }

  try {
    const res = await handler({
      requestContext: { http: { method: 'GET', path: '/weather' } },
      queryStringParameters: { lat: '44.9778', lon: '-93.265' },
    })
    assert.equal(res.statusCode, 504)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('compiled bundle aws/dist/index.mjs executes health and weather validation end-to-end', async () => {
  const { handler: bundledHandler } = await import('../dist/index.mjs')
  const health = await bundledHandler({
    requestContext: { http: { method: 'GET', path: '/health' } },
  })
  assert.equal(health.statusCode, 200)
  assert.equal(JSON.parse(health.body).ok, true)

  const badWeather = await bundledHandler({
    requestContext: { http: { method: 'GET', path: '/weather' } },
    queryStringParameters: { lat: '200', lon: '0' },
  })
  assert.equal(badWeather.statusCode, 400)
})
