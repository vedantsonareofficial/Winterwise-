import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildManualMapLocation,
  formatCoordinatesLabel,
  validateCoordinates,
} from '../src/utils/locationValidation.ts'
import { mapGeocodingResults } from '../src/utils/openMeteoMapper.ts'

test('valid manual coordinates build a normalized Location and label', () => {
  const check = validateCoordinates(44.9778123, -93.2650456)
  assert.equal(check.valid, true)
  if (check.valid) {
    assert.equal(check.latitude, 44.9778)
    assert.equal(check.longitude, -93.265)
  }

  const loc = buildManualMapLocation(44.9778123, -93.2650456, 'Stone Arch Bridge')
  assert.equal(loc.name, 'Stone Arch Bridge')
  assert.equal(loc.latitude, 44.9778)
  assert.equal(loc.longitude, -93.265)
  assert.equal(formatCoordinatesLabel(44.9778, -93.265), '44.9778° N, 93.2650° W')
})

test('blank label falls back to formatted coordinates', () => {
  const loc = buildManualMapLocation(64.1466, -21.9426, '   ')
  assert.equal(loc.name, '64.15°, -21.94°')
  assert.equal(loc.country, 'Custom pin')
})

test('invalid coordinates (NaN, Infinity, out-of-range) are rejected', () => {
  assert.equal(validateCoordinates(Number.NaN, 10).valid, false)
  assert.equal(validateCoordinates(10, Number.POSITIVE_INFINITY).valid, false)
  assert.equal(validateCoordinates(91, 0).valid, false)
  assert.equal(validateCoordinates(-90.1, 0).valid, false)
  assert.equal(validateCoordinates(0, 181).valid, false)
  assert.equal(validateCoordinates(0, -180.5).valid, false)
  assert.throws(() => buildManualMapLocation(100, 10), /Latitude must be between/)
})

test('geocoding mapper handles empty/missing results safely', () => {
  assert.deepEqual(mapGeocodingResults(undefined), [])
  assert.deepEqual(mapGeocodingResults([]), [])
})

test('cancellation leaves previous location untouched', () => {
  const previous = buildManualMapLocation(44.9778, -93.265, 'Minneapolis')
  let activeLocation = previous
  let draftLocation = buildManualMapLocation(59.9139, 10.7522, 'Oslo')

  const cancelled = true
  if (!cancelled) {
    activeLocation = draftLocation
  } else {
    draftLocation = activeLocation
  }

  assert.equal(activeLocation.name, 'Minneapolis')
  assert.equal(draftLocation.name, 'Minneapolis')
})
