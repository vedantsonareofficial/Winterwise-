import axios from 'axios'
import type { Location, StitchWeatherViewModel } from '../types/weather'
import { validateCoordinates } from '../utils/locationValidation'
import {
  GEOCODING_BASE_URL,
  OPEN_METEO_BASE_URL,
  buildForecastQueryParams,
  mapGeocodingResults,
  mapOpenMeteoResponseToViewModel,
  validateOpenMeteoForecastResponse,
  validateWeatherViewModel,
  type OpenMeteoGeocodingResult,
} from '../utils/openMeteoMapper'
import {
  WeatherHttpError,
  fetchWithBoundedRetry,
  isAbortError,
  parseRetryAfterHeader,
} from '../utils/weatherReliability'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

export const DEFAULT_LOCATION: Location = {
  name: 'Minneapolis',
  latitude: 44.9778,
  longitude: -93.265,
  country: 'United States',
  admin1: 'Minnesota',
  timezone: 'America/Chicago',
}

export const PRESET_LOCATIONS: Location[] = [
  DEFAULT_LOCATION,
  {
    name: 'Ottawa',
    latitude: 45.4215,
    longitude: -75.6972,
    country: 'Canada',
    admin1: 'Ontario',
    timezone: 'America/Toronto',
  },
  {
    name: 'Reykjavik',
    latitude: 64.1466,
    longitude: -21.9426,
    country: 'Iceland',
    timezone: 'Atlantic/Reykjavik',
  },
  {
    name: 'Oslo',
    latitude: 59.9139,
    longitude: 10.7522,
    country: 'Norway',
    timezone: 'Europe/Oslo',
  },
  {
    name: 'Denver',
    latitude: 39.7392,
    longitude: -104.9903,
    country: 'United States',
    admin1: 'Colorado',
    timezone: 'America/Denver',
  },
]

export function isAwsBackendConfigured(): boolean {
  return API_BASE_URL.length > 0
}

function normalizeAxiosError(err: unknown): Error {
  if (isAbortError(err)) {
    return err instanceof Error ? err : new DOMException('Aborted', 'AbortError')
  }

  if (axios.isAxiosError(err)) {
    const status = err.response?.status
    if (typeof status === 'number') {
      const retryAfter = parseRetryAfterHeader(
        err.response?.headers?.['retry-after']
      )
      const serverMsg =
        typeof err.response?.data?.error === 'string'
          ? err.response.data.error
          : `Weather service returned HTTP ${status}`
      if (status === 429) {
        return new WeatherHttpError(
          429,
          'Rate limit reached (HTTP 429). Refresh paused briefly.',
          retryAfter
        )
      }
      return new WeatherHttpError(status, serverMsg, retryAfter)
    }

    if (err.code === 'ECONNABORTED') {
      return new WeatherHttpError(408, 'Weather request timed out.')
    }
    return new WeatherHttpError(503, err.message || 'Network error reaching weather API.')
  }

  return err instanceof Error ? err : new Error('Unexpected weather fetch error.')
}

/**
 * Search cities worldwide via AWS API Gateway (when VITE_API_BASE_URL is set)
 * or directly via Open-Meteo Geocoding API.
 */
export async function searchLocations(
  query: string,
  signal?: AbortSignal
): Promise<Location[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  if (API_BASE_URL) {
    const response = await axios.get<{ results?: Location[] }>(
      `${API_BASE_URL}/locations`,
      {
        params: { q: trimmed },
        timeout: 8000,
        signal,
      }
    )
    return Array.isArray(response.data?.results) ? response.data.results : []
  }

  const response = await axios.get<{ results?: OpenMeteoGeocodingResult[] }>(
    `${GEOCODING_BASE_URL}/search`,
    {
      params: {
        name: trimmed,
        count: 6,
        language: 'en',
        format: 'json',
      },
      timeout: 8000,
      signal,
    }
  )

  return mapGeocodingResults(
    Array.isArray(response.data?.results) ? response.data.results : []
  )
}

/**
 * Fetch real-time weather & recommendations via AWS API Gateway + Lambda
 * (when VITE_API_BASE_URL is configured) or directly from Open-Meteo,
 * using bounded retries, timeouts, AbortController, and strict payload validation.
 */
export async function fetchOpenMeteoWeather(
  location: Location,
  signal?: AbortSignal
): Promise<StitchWeatherViewModel> {
  const coordCheck = validateCoordinates(location.latitude, location.longitude)
  if (!coordCheck.valid) {
    throw new WeatherHttpError(400, coordCheck.error)
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Device is offline.')
  }

  return fetchWithBoundedRetry(
    async () => {
      try {
        if (API_BASE_URL) {
          const response = await axios.get<unknown>(`${API_BASE_URL}/weather`, {
            params: {
              lat: coordCheck.latitude,
              lon: coordCheck.longitude,
              name: location.name,
            },
            timeout: 10_000,
            signal,
          })
          return validateWeatherViewModel(response.data)
        }

        const response = await axios.get<unknown>(
          `${OPEN_METEO_BASE_URL}/forecast`,
          {
            params: buildForecastQueryParams(
              coordCheck.latitude,
              coordCheck.longitude
            ),
            timeout: 10_000,
            signal,
          }
        )

        const validated = validateOpenMeteoForecastResponse(response.data)
        return mapOpenMeteoResponseToViewModel(
          validated,
          location.name,
          'Live Open-Meteo data · All times local'
        )
      } catch (err) {
        throw normalizeAxiosError(err)
      }
    },
    { signal }
  )
}
