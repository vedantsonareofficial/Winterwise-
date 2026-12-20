import {
  GEOCODING_BASE_URL,
  OPEN_METEO_BASE_URL,
  buildForecastQueryParams,
  mapGeocodingResults,
  mapOpenMeteoResponseToViewModel,
  validateOpenMeteoForecastResponse,
  type OpenMeteoGeocodingResult,
} from '../../winterwise-app/src/utils/openMeteoMapper.ts'

export interface ApiGatewayEvent {
  version?: string
  rawPath?: string
  path?: string
  httpMethod?: string
  queryStringParameters?: Record<string, string | undefined> | null
  requestContext?: {
    http?: {
      method?: string
      path?: string
    }
  }
}

export interface ApiGatewayResponse {
  statusCode: number
  headers: Record<string, string>
  body: string
}

const CORS_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}

function jsonResponse(
  statusCode: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {}
): ApiGatewayResponse {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, ...extraHeaders },
    body: JSON.stringify(payload),
  }
}

function getMethod(event: ApiGatewayEvent): string {
  return (
    event.requestContext?.http?.method ??
    event.httpMethod ??
    'GET'
  ).toUpperCase()
}

function getPath(event: ApiGatewayEvent): string {
  const raw = event.rawPath ?? event.requestContext?.http?.path ?? event.path ?? '/'
  const normalized = raw.replace(/\/+$/, '') || '/'
  // Strip optional API Gateway stage prefix (e.g. /prod/weather -> /weather)
  const segments = normalized.split('/').filter(Boolean)
  if (segments.length >= 2 && ['prod', 'dev', 'stage', 'v1'].includes(segments[0])) {
    return `/${segments.slice(1).join('/')}`
  }
  return normalized
}

async function handleWeatherRequest(
  params: Record<string, string | undefined>
): Promise<ApiGatewayResponse> {
  const rawLat = (params.lat ?? '').trim()
  const rawLon = (params.lon ?? '').trim()
  const lat = rawLat === '' ? Number.NaN : Number(rawLat)
  const lon = rawLon === '' ? Number.NaN : Number(rawLon)
  const locationName = (params.name ?? '').trim().slice(0, 120) || 'Selected Location'

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return jsonResponse(400, {
      error: 'Invalid coordinates. Provide numeric lat (-90..90) and lon (-180..180).',
    })
  }

  const query = new URLSearchParams(buildForecastQueryParams(lat, lon))
  const url = `${OPEN_METEO_BASE_URL}/forecast?${query.toString()}`

  let upstream: Response
  try {
    upstream = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      return jsonResponse(504, { error: 'Upstream weather provider timed out.' })
    }
    throw err
  }

  if (upstream.status === 429) {
    const retryAfter = upstream.headers.get('retry-after')
    return jsonResponse(
      429,
      { error: 'Upstream weather provider rate limit exceeded.' },
      retryAfter ? { 'Retry-After': retryAfter } : {}
    )
  }

  if (!upstream.ok) {
    return jsonResponse(502, {
      error: `Open-Meteo forecast request failed (${upstream.status}).`,
    })
  }

  let rawJson: unknown
  try {
    rawJson = await upstream.json()
  } catch {
    return jsonResponse(502, { error: 'Open-Meteo returned malformed JSON.' })
  }

  let forecastData
  try {
    forecastData = validateOpenMeteoForecastResponse(rawJson)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid upstream weather payload.'
    return jsonResponse(502, { error: msg })
  }

  const viewModel = mapOpenMeteoResponseToViewModel(
    forecastData,
    locationName,
    'AWS Lambda + Open-Meteo · All times local'
  )

  return jsonResponse(200, viewModel, {
    'Cache-Control': 'public, max-age=300',
  })
}

async function handleLocationsRequest(
  params: Record<string, string | undefined>
): Promise<ApiGatewayResponse> {
  const queryText = (params.q ?? params.name ?? '').trim()
  if (queryText.length < 2 || queryText.length > 100) {
    return jsonResponse(400, {
      error: 'Query parameter "q" must be between 2 and 100 characters.',
    })
  }

  const query = new URLSearchParams({
    name: queryText,
    count: '6',
    language: 'en',
    format: 'json',
  })

  let upstream: Response
  try {
    upstream = await fetch(`${GEOCODING_BASE_URL}/search?${query.toString()}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      return jsonResponse(504, { error: 'Upstream geocoding provider timed out.' })
    }
    throw err
  }

  if (upstream.status === 429) {
    const retryAfter = upstream.headers.get('retry-after')
    return jsonResponse(
      429,
      { error: 'Upstream geocoding rate limit exceeded.' },
      retryAfter ? { 'Retry-After': retryAfter } : {}
    )
  }

  if (!upstream.ok) {
    return jsonResponse(502, {
      error: `Open-Meteo geocoding request failed (${upstream.status}).`,
    })
  }

  let data: { results?: OpenMeteoGeocodingResult[] }
  try {
    data = (await upstream.json()) as { results?: OpenMeteoGeocodingResult[] }
  } catch {
    return jsonResponse(502, { error: 'Open-Meteo geocoding returned malformed JSON.' })
  }

  return jsonResponse(
    200,
    { results: Array.isArray(data?.results) ? mapGeocodingResults(data.results) : [] },
    { 'Cache-Control': 'public, max-age=3600' }
  )
}

/**
 * AWS Lambda handler supporting API Gateway HTTP API (v2) and REST API (v1).
 */
export async function handler(event: ApiGatewayEvent): Promise<ApiGatewayResponse> {
  const method = getMethod(event)
  const path = getPath(event)
  const params = event.queryStringParameters ?? {}

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' }
  }

  if (method !== 'GET') {
    return jsonResponse(405, { error: `Method ${method} not allowed.` })
  }

  try {
    if (path === '/health' || path === '/') {
      return jsonResponse(200, {
        ok: true,
        service: 'winterwise-api',
        runtime: 'aws-lambda',
        endpoints: ['/weather?lat=44.9778&lon=-93.265&name=Minneapolis', '/locations?q=Minneapolis', '/health'],
      })
    }

    if (path === '/weather') {
      return await handleWeatherRequest(params)
    }

    if (path === '/locations') {
      return await handleLocationsRequest(params)
    }

    return jsonResponse(404, { error: `Route "${path}" not found.` })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error'
    return jsonResponse(500, { error: message })
  }
}
