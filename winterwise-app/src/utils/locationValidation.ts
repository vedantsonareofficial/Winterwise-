import type { Location } from '../types/weather.ts'

export type CoordinateValidationResult =
  | { valid: true; latitude: number; longitude: number }
  | { valid: false; error: string }

/**
 * Validate latitude (-90..90) and longitude (-180..180) and normalize to 4 decimals.
 */
export function validateCoordinates(
  latitude: number,
  longitude: number
): CoordinateValidationResult {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return {
      valid: false,
      error: 'Coordinates must be valid numbers.',
    }
  }

  if (latitude < -90 || latitude > 90) {
    return {
      valid: false,
      error: 'Latitude must be between -90° and 90°.',
    }
  }

  if (longitude < -180 || longitude > 180) {
    return {
      valid: false,
      error: 'Longitude must be between -180° and 180°.',
    }
  }

  return {
    valid: true,
    latitude: Math.round(latitude * 10000) / 10000,
    longitude: Math.round(longitude * 10000) / 10000,
  }
}

export function formatCoordinatesLabel(latitude: number, longitude: number): string {
  const latDir = latitude >= 0 ? 'N' : 'S'
  const lonDir = longitude >= 0 ? 'E' : 'W'
  return `${Math.abs(latitude).toFixed(4)}° ${latDir}, ${Math.abs(longitude).toFixed(4)}° ${lonDir}`
}

/**
 * Build a validated Location object from manual map coordinates.
 */
export function buildManualMapLocation(
  latitude: number,
  longitude: number,
  label?: string
): Location {
  const check = validateCoordinates(latitude, longitude)
  if (!check.valid) {
    throw new Error(check.error)
  }

  const trimmed = label?.trim()
  const name =
    trimmed && trimmed.length > 0
      ? trimmed
      : `${check.latitude.toFixed(2)}°, ${check.longitude.toFixed(2)}°`

  return {
    name,
    latitude: check.latitude,
    longitude: check.longitude,
    country: 'Custom pin',
    timezone: 'auto',
  }
}
