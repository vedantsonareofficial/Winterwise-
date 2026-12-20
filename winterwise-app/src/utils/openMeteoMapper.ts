import { evaluateEnvironmentalRecommendations } from '../services/recommendationService.ts'
import type {
  HourlyPoint,
  Location,
  RestOfTodayItem,
  StitchWeatherViewModel,
  WeatherMetrics,
} from '../types/weather.ts'
import {
  degreesToCardinal,
  formatDateEyebrow,
  formatHour12,
  formatObservedTimestamp,
  formatSnowCm,
  formatVisibilityKm,
  getConditionLabel,
  parseLocalIsoParts,
} from './weatherFormatters.ts'

export const OPEN_METEO_BASE_URL = 'https://api.open-meteo.com/v1'
export const GEOCODING_BASE_URL = 'https://geocoding-api.open-meteo.com/v1'

export interface OpenMeteoGeocodingResult {
  id: number
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
  timezone?: string
}

export interface OpenMeteoForecastResponse {
  timezone: string
  current: {
    time: string
    temperature_2m: number
    relative_humidity_2m: number
    apparent_temperature: number
    precipitation: number
    weather_code: number
    wind_speed_10m: number
    wind_direction_10m: number
  }
  hourly: {
    time: string[]
    temperature_2m: number[]
    apparent_temperature: number[]
    snowfall: number[]
    precipitation: number[]
    visibility: number[]
    weather_code: number[]
  }
  daily: {
    time: string[]
    sunset: string[]
  }
}

export function buildForecastQueryParams(latitude: number, longitude: number) {
  return {
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'apparent_temperature',
      'snowfall',
      'precipitation',
      'visibility',
      'weather_code',
    ].join(','),
    daily: 'sunset',
    timezone: 'auto',
    forecast_days: '2',
  }
}

export function mapGeocodingResults(
  results: OpenMeteoGeocodingResult[] = []
): Location[] {
  return results.map((item) => ({
    id: item.id,
    name: item.name,
    latitude: item.latitude,
    longitude: item.longitude,
    country: item.country ?? '',
    admin1: item.admin1,
    timezone: item.timezone ?? 'auto',
  }))
}

function findCurrentHourIndex(hourlyTimes: string[], currentTimeIso: string): number {
  const currentHourPrefix = currentTimeIso.slice(0, 13)
  const exactIndex = hourlyTimes.findIndex((t) => t.startsWith(currentHourPrefix))
  return exactIndex >= 0 ? exactIndex : 0
}

function buildChartHourlyWindow(
  hourly: OpenMeteoForecastResponse['hourly'],
  startIndex: number
): HourlyPoint[] {
  const points: HourlyPoint[] = []
  const maxPoints = 5

  for (let step = 0; step < maxPoints; step++) {
    const idx = Math.min(startIndex + step * 2, hourly.time.length - 1)
    const timeIso = hourly.time[idx]
    const { hour } = parseLocalIsoParts(timeIso)

    points.push({
      timeIso,
      timeLabel: formatHour12(hour),
      airTemp: Math.round(hourly.temperature_2m[idx]),
      feelsLike: Math.round(hourly.apparent_temperature[idx]),
      snowfallCm: formatSnowCm(hourly.snowfall[idx] ?? 0),
      precipitationMm: Math.round((hourly.precipitation[idx] ?? 0) * 10) / 10,
      visibilityKm: formatVisibilityKm(hourly.visibility[idx] ?? 10000),
      weatherCode: hourly.weather_code[idx] ?? 0,
    })
  }

  if (points.length > 0) {
    let warmestIdx = 0
    for (let i = 1; i < points.length; i++) {
      if (points[i].feelsLike > points[warmestIdx].feelsLike) {
        warmestIdx = i
      }
    }
    points[warmestIdx] = { ...points[warmestIdx], isWarmest: true }
  }

  return points
}

function buildRestOfToday(
  hourly: OpenMeteoForecastResponse['hourly'],
  currentIdx: number,
  sunsetFormatted: string,
  currentCondition: string
): RestOfTodayItem[] {
  const lookaheadSliceEnd = Math.min(currentIdx + 8, hourly.time.length)
  let totalSnowCm = 0
  let peakSnowHourLabel = ''
  let peakSnowCm = 0
  let totalPrecipMm = 0

  for (let i = currentIdx; i < lookaheadSliceEnd; i++) {
    const snow = hourly.snowfall[i] ?? 0
    const precip = hourly.precipitation[i] ?? 0
    totalSnowCm += snow
    totalPrecipMm += precip
    if (snow > peakSnowCm) {
      peakSnowCm = snow
      const { hour } = parseLocalIsoParts(hourly.time[i])
      peakSnowHourLabel = formatHour12(hour)
    }
  }

  const roundedSnow = formatSnowCm(totalSnowCm)
  let weatherRow: RestOfTodayItem

  if (roundedSnow > 0) {
    weatherRow = {
      id: 'snow',
      icon: 'snow',
      title: currentCondition.toLowerCase().includes('snow')
        ? currentCondition
        : 'Snow expected',
      subtitle: 'Next 8 hours forecast',
      value: peakSnowHourLabel
        ? `${roundedSnow} cm near ${peakSnowHourLabel}`
        : `${roundedSnow} cm expected`,
    }
  } else if (totalPrecipMm >= 0.2) {
    weatherRow = {
      id: 'snow',
      icon: 'snow',
      title: currentCondition,
      subtitle: 'Next 8 hours forecast',
      value: `${Math.round(totalPrecipMm * 10) / 10} mm precip`,
    }
  } else {
    weatherRow = {
      id: 'snow',
      icon: 'snow',
      title: currentCondition,
      subtitle: 'Dry conditions expected',
      value: '0 cm snow',
    }
  }

  return [
    weatherRow,
    {
      id: 'sunset',
      icon: 'sunset',
      title: 'Sunset',
      subtitle: 'Plan to be back before dark',
      value: sunsetFormatted,
    },
  ]
}

/**
 * Shared pure mapper used by both the React frontend and the AWS Lambda handler.
 */
export function mapOpenMeteoResponseToViewModel(
  data: OpenMeteoForecastResponse,
  locationName: string,
  sourceLabel: string
): StitchWeatherViewModel {
  const { current, hourly, daily } = data

  const currentIdx = findCurrentHourIndex(hourly.time, current.time)
  const nextHourIdx = Math.min(currentIdx + 1, hourly.time.length - 1)

  const sunsetIso = daily.sunset[0] ?? current.time
  const sunsetParts = parseLocalIsoParts(sunsetIso)
  const sunsetTime = formatHour12(sunsetParts.hour, sunsetParts.minute, true)

  const condition = getConditionLabel(current.weather_code)
  const windDirectionDeg = Math.round(current.wind_direction_10m)
  const windCardinal = degreesToCardinal(windDirectionDeg)

  const hourlyWindow = buildChartHourlyWindow(hourly, currentIdx)
  const warmestPoint =
    hourlyWindow.find((pt) => pt.isWarmest) ?? hourlyWindow[0]

  const snowNextHourCm = formatSnowCm(hourly.snowfall[nextHourIdx] ?? 0)
  const visibilityKm = formatVisibilityKm(hourly.visibility[currentIdx] ?? 10000)

  const metrics: WeatherMetrics = {
    locationName,
    observedAtLabel: formatObservedTimestamp(current.time),
    dateEyebrow: formatDateEyebrow(current.time),
    temperatureC: Math.round(current.temperature_2m),
    condition,
    conditionCode: current.weather_code,
    feelsLikeC: Math.round(current.apparent_temperature),
    windCardinal,
    windDirectionDeg,
    windSpeedKmh: Math.round(current.wind_speed_10m),
    snowNextHourCm,
    visibilityKm,
    humidityPct: Math.round(current.relative_humidity_2m),
    sunsetTime,
    hourly: hourlyWindow,
    warmestSummary: {
      timeLabel: warmestPoint?.timeLabel ?? '--',
      feelsLikeC: warmestPoint?.feelsLike ?? Math.round(current.apparent_temperature),
    },
    restOfToday: buildRestOfToday(hourly, currentIdx, sunsetTime, condition),
  }

  const advice = evaluateEnvironmentalRecommendations(metrics)

  return {
    ...metrics,
    ...advice,
    sourceLabel,
    isSampleFallback: false,
  }
}

/**
 * Validate raw Open-Meteo JSON payload so empty, truncated, or malformed
 * responses fail loudly with a clear error instead of crashing downstream UI.
 */
export function validateOpenMeteoForecastResponse(
  raw: unknown
): OpenMeteoForecastResponse {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Weather API returned an empty or non-object payload.')
  }

  const data = raw as Partial<OpenMeteoForecastResponse>
  const current = data.current
  const hourly = data.hourly
  const daily = data.daily

  if (
    !current ||
    typeof current.time !== 'string' ||
    !Number.isFinite(current.temperature_2m) ||
    !Number.isFinite(current.apparent_temperature) ||
    !Number.isFinite(current.wind_speed_10m) ||
    !Number.isFinite(current.wind_direction_10m) ||
    !Number.isFinite(current.relative_humidity_2m) ||
    !Number.isFinite(current.weather_code)
  ) {
    throw new Error('Weather API response is missing required current conditions.')
  }

  if (
    !hourly ||
    !Array.isArray(hourly.time) ||
    hourly.time.length === 0 ||
    !Array.isArray(hourly.temperature_2m) ||
    !Array.isArray(hourly.apparent_temperature)
  ) {
    throw new Error('Weather API response is missing required hourly series.')
  }

  if (!daily || !Array.isArray(daily.sunset)) {
    throw new Error('Weather API response is missing daily sunset data.')
  }

  return data as OpenMeteoForecastResponse
}

/**
 * Validate a StitchWeatherViewModel returned by the AWS Lambda backend.
 */
export function validateWeatherViewModel(raw: unknown): StitchWeatherViewModel {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Backend weather response is empty or malformed.')
  }

  const vm = raw as Partial<StitchWeatherViewModel>
  if (
    typeof vm.locationName !== 'string' ||
    !Number.isFinite(vm.temperatureC) ||
    !Number.isFinite(vm.feelsLikeC) ||
    !Array.isArray(vm.hourly) ||
    !vm.todayPrecaution ||
    !Array.isArray(vm.checklist)
  ) {
    throw new Error('Backend weather response is missing required display fields.')
  }

  return vm as StitchWeatherViewModel
}
