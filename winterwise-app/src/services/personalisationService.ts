import type {
  OutdoorActivityType,
  OutdoorDuration,
  PersonalisationPreferences,
  PersonalisedEquipmentItem,
  PersonalisedEquipmentPlan,
  RecommendationSource,
} from '../types/personalisation.ts'
import type { WeatherMetrics } from '../types/weather.ts'

export const PERSONALISATION_PREFS_STORAGE_KEY = 'winterwise.personalisation.prefs.v1'
export const PERSONALISATION_CHECKLIST_STORAGE_KEY =
  'winterwise.personalisation.checklist.v1'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const DEFAULT_PERSONALISATION_PREFERENCES: PersonalisationPreferences = {
  version: 1,
  coldExtremities: false,
  windAndColdSensitive: false,
  drySkinCare: false,
  sunsetVisibility: false,
  icyFootingPrecaution: false,
  activityType: 'short_walk',
  outdoorDuration: '15_to_45m',
}

export const ACTIVITY_OPTIONS: ReadonlyArray<{
  value: OutdoorActivityType
  label: string
}> = [
  { value: 'short_walk', label: 'Short walk' },
  { value: 'long_walk', label: 'Long walk' },
  { value: 'cycling', label: 'Cycling' },
  { value: 'two_wheeler', label: 'Two-wheeler' },
  { value: 'public_transport', label: 'Public transit' },
]

export const DURATION_OPTIONS: ReadonlyArray<{
  value: OutdoorDuration
  label: string
}> = [
  { value: 'under_15m', label: '< 15 min' },
  { value: '15_to_45m', label: '15–45 min' },
  { value: '45_to_90m', label: '45–90 min' },
  { value: 'over_90m', label: '90+ min' },
]

export const PREFERENCE_TOGGLE_DEFINITIONS: ReadonlyArray<{
  key: keyof Pick<
    PersonalisationPreferences,
    | 'coldExtremities'
    | 'windAndColdSensitive'
    | 'drySkinCare'
    | 'sunsetVisibility'
    | 'icyFootingPrecaution'
  >
  title: string
  description: string
}> = [
  {
    key: 'coldExtremities',
    title: 'Cold hands or feet easily',
    description: 'Prioritize insulated gloves, warm socks, and toe coverage',
  },
  {
    key: 'windAndColdSensitive',
    title: 'Extra wind & cold protection',
    description: 'Lower cold thresholds for windproof outer layers',
  },
  {
    key: 'drySkinCare',
    title: 'Dry skin or chapped lips',
    description: 'Add moisturizer and lip balm reminders in cold or dry air',
  },
  {
    key: 'sunsetVisibility',
    title: 'Extra visibility near sunset',
    description: 'Suggest bright or reflective gear ahead of dusk',
  },
  {
    key: 'icyFootingPrecaution',
    title: 'Extra caution on icy paths',
    description: 'Prioritize high-traction footwear near freezing temperatures',
  },
]

const VALID_ACTIVITIES = new Set<OutdoorActivityType>(
  ACTIVITY_OPTIONS.map((opt) => opt.value)
)
const VALID_DURATIONS = new Set<OutdoorDuration>(
  DURATION_OPTIONS.map((opt) => opt.value)
)

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

/**
 * Safely parse saved personalisation preferences, handling missing, malformed,
 * or older/partial data without throwing.
 */
export function parseStoredPreferences(raw: string | null): PersonalisationPreferences {
  if (!raw) return { ...DEFAULT_PERSONALISATION_PREFERENCES }

  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_PERSONALISATION_PREFERENCES }
    }

    const record = parsed as Record<string, unknown>
    const activity =
      typeof record.activityType === 'string' &&
      VALID_ACTIVITIES.has(record.activityType as OutdoorActivityType)
        ? (record.activityType as OutdoorActivityType)
        : DEFAULT_PERSONALISATION_PREFERENCES.activityType

    const duration =
      typeof record.outdoorDuration === 'string' &&
      VALID_DURATIONS.has(record.outdoorDuration as OutdoorDuration)
        ? (record.outdoorDuration as OutdoorDuration)
        : DEFAULT_PERSONALISATION_PREFERENCES.outdoorDuration

    return {
      version: 1,
      coldExtremities:
        typeof record.coldExtremities === 'boolean'
          ? record.coldExtremities
          : DEFAULT_PERSONALISATION_PREFERENCES.coldExtremities,
      windAndColdSensitive:
        typeof record.windAndColdSensitive === 'boolean'
          ? record.windAndColdSensitive
          : DEFAULT_PERSONALISATION_PREFERENCES.windAndColdSensitive,
      drySkinCare:
        typeof record.drySkinCare === 'boolean'
          ? record.drySkinCare
          : DEFAULT_PERSONALISATION_PREFERENCES.drySkinCare,
      sunsetVisibility:
        typeof record.sunsetVisibility === 'boolean'
          ? record.sunsetVisibility
          : DEFAULT_PERSONALISATION_PREFERENCES.sunsetVisibility,
      icyFootingPrecaution:
        typeof record.icyFootingPrecaution === 'boolean'
          ? record.icyFootingPrecaution
          : DEFAULT_PERSONALISATION_PREFERENCES.icyFootingPrecaution,
      activityType: activity,
      outdoorDuration: duration,
    }
  } catch {
    return { ...DEFAULT_PERSONALISATION_PREFERENCES }
  }
}

export function parseStoredChecklistMap(raw: string | null): Record<string, boolean> {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const clean: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') {
        clean[k] = v
      }
    }
    return clean
  } catch {
    return {}
  }
}

export function loadPreferences(
  storage: StorageLike | null = getBrowserStorage()
): PersonalisationPreferences {
  if (!storage) return { ...DEFAULT_PERSONALISATION_PREFERENCES }
  try {
    return parseStoredPreferences(storage.getItem(PERSONALISATION_PREFS_STORAGE_KEY))
  } catch {
    return { ...DEFAULT_PERSONALISATION_PREFERENCES }
  }
}

export function savePreferences(
  prefs: PersonalisationPreferences,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return
  try {
    storage.setItem(PERSONALISATION_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function resetPreferences(
  storage: StorageLike | null = getBrowserStorage()
): PersonalisationPreferences {
  if (storage) {
    try {
      storage.removeItem(PERSONALISATION_PREFS_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
  return { ...DEFAULT_PERSONALISATION_PREFERENCES }
}

export function loadPersonalisedChecklist(
  storage: StorageLike | null = getBrowserStorage()
): Record<string, boolean> {
  if (!storage) return {}
  try {
    return parseStoredChecklistMap(
      storage.getItem(PERSONALISATION_CHECKLIST_STORAGE_KEY)
    )
  } catch {
    return {}
  }
}

export function savePersonalisedChecklist(
  checkedMap: Record<string, boolean>,
  storage: StorageLike | null = getBrowserStorage()
): void {
  if (!storage) return
  try {
    storage.setItem(
      PERSONALISATION_CHECKLIST_STORAGE_KEY,
      JSON.stringify(checkedMap)
    )
  } catch {
    // Ignore storage errors
  }
}

export function resetPersonalisedChecklist(
  storage: StorageLike | null = getBrowserStorage()
): Record<string, boolean> {
  if (storage) {
    try {
      storage.removeItem(PERSONALISATION_CHECKLIST_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
  return {}
}

function parseMinutesFrom12h(timeStr: string): number | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(timeStr.trim())
  if (!match) return null
  let hour = Number(match[1]) % 12
  const minute = Number(match[2])
  if (match[3].toUpperCase() === 'PM') hour += 12
  return hour * 60 + minute
}

function isNearOrPastSunset(observedAtLabel: string, sunsetTime: string): boolean {
  const timePart = observedAtLabel.split('·')[1]
  if (!timePart) return false
  const currentMinutes = parseMinutesFrom12h(timePart)
  const sunsetMinutes = parseMinutesFrom12h(sunsetTime)
  if (currentMinutes === null || sunsetMinutes === null) return false
  return currentMinutes >= sunsetMinutes - 90
}

function getSourceBadge(source: RecommendationSource): string {
  if (source === 'combined') return 'Weather + preference'
  if (source === 'weather') return 'Weather rule'
  return 'Your preference'
}

export function countActivePreferences(prefs: PersonalisationPreferences): number {
  let count = 0
  if (prefs.coldExtremities) count += 1
  if (prefs.windAndColdSensitive) count += 1
  if (prefs.drySkinCare) count += 1
  if (prefs.sunsetVisibility) count += 1
  if (prefs.icyFootingPrecaution) count += 1
  if (prefs.activityType !== DEFAULT_PERSONALISATION_PREFERENCES.activityType) {
    count += 1
  }
  if (prefs.outdoorDuration !== DEFAULT_PERSONALISATION_PREFERENCES.outdoorDuration) {
    count += 1
  }
  return count
}

/**
 * Combine user preferences and live weather metrics into a deduplicated,
 * explainable equipment plan where every item cites its trigger.
 */
export function generatePersonalisedEquipment(
  prefs: PersonalisationPreferences,
  metrics: WeatherMetrics
): PersonalisedEquipmentPlan {
  const itemMap = new Map<string, PersonalisedEquipmentItem>()

  function upsertItem(
    id: string,
    candidate: Omit<PersonalisedEquipmentItem, 'id' | 'sourceBadge'>
  ) {
    const existing = itemMap.get(id)
    if (!existing) {
      itemMap.set(id, {
        id,
        ...candidate,
        sourceBadge: getSourceBadge(candidate.source),
      })
      return
    }

    const mergedSource: RecommendationSource =
      existing.source === candidate.source ? existing.source : 'combined'
    const priorityRank = { high: 0, medium: 1, low: 2 }
    const mergedPriority =
      priorityRank[candidate.priority] < priorityRank[existing.priority]
        ? candidate.priority
        : existing.priority

    const combinedReason = existing.reason.includes(candidate.reason)
      ? existing.reason
      : `${existing.reason} + ${candidate.reason}`

    itemMap.set(id, {
      id,
      title:
        priorityRank[candidate.priority] < priorityRank[existing.priority]
          ? candidate.title
          : existing.title,
      subtitle:
        priorityRank[candidate.priority] < priorityRank[existing.priority]
          ? candidate.subtitle
          : existing.subtitle,
      source: mergedSource,
      sourceBadge: getSourceBadge(mergedSource),
      reason: combinedReason,
      priority: mergedPriority,
    })
  }

  const hasSnow =
    metrics.snowNextHourCm > 0 ||
    metrics.condition.toLowerCase().includes('snow')
  const isLongOuting =
    prefs.outdoorDuration === '45_to_90m' || prefs.outdoorDuration === 'over_90m'
  const isExposedRide =
    prefs.activityType === 'cycling' || prefs.activityType === 'two_wheeler'
  const isWalking =
    prefs.activityType === 'short_walk' || prefs.activityType === 'long_walk'
  const nearDark = isNearOrPastSunset(metrics.observedAtLabel, metrics.sunsetTime)

  // 1. Footwear & Traction
  const weatherIceRisk =
    metrics.temperatureC <= 0 ||
    (metrics.temperatureC <= 2 && (hasSnow || metrics.humidityPct >= 75))
  const prefIceRisk = prefs.icyFootingPrecaution && metrics.temperatureC <= 5

  if (weatherIceRisk && prefIceRisk) {
    upsertItem('footwear', {
      title: 'High-traction winter boots',
      subtitle: 'Deep tread or ice cleats for slippery paths',
      source: 'combined',
      priority: 'high',
      reason: `Air ${metrics.temperatureC}°C with icy-path caution enabled`,
    })
  } else if (weatherIceRisk) {
    upsertItem('footwear', {
      title: 'Boots with good grip',
      subtitle: 'Non-slip sole for freezing sidewalks and steps',
      source: 'weather',
      priority: 'high',
      reason: `Air temp ${metrics.temperatureC}°C with ${metrics.humidityPct}% humidity`,
    })
  } else if (prefIceRisk) {
    upsertItem('footwear', {
      title: 'Grippy walking shoes',
      subtitle: 'Extra traction for shaded or cool surfaces',
      source: 'preference',
      priority: 'medium',
      reason: `Icy-path caution enabled while temp is ${metrics.temperatureC}°C`,
    })
  }

  // 2. Gloves & Warm Socks (Extremities)
  const weatherColdHands = metrics.feelsLikeC <= 2 || metrics.windSpeedKmh >= 25
  const prefColdHands = prefs.coldExtremities

  if (prefColdHands && weatherColdHands) {
    upsertItem('gloves', {
      title: 'Insulated gloves & thermal socks',
      subtitle: 'Wind-blocking handwear and warm wool socks',
      source: 'combined',
      priority: 'high',
      reason: `Cold hands/feet preference + feels like ${metrics.feelsLikeC}°C`,
    })
  } else if (prefColdHands && (metrics.feelsLikeC <= 12 || isExposedRide)) {
    upsertItem('gloves', {
      title: 'Lined gloves & warm socks',
      subtitle: 'Protect fingers and toes from chill',
      source: 'preference',
      priority: 'medium',
      reason: `Cold hands/feet preference at ${metrics.feelsLikeC}°C (${ACTIVITY_OPTIONS.find((a) => a.value === prefs.activityType)?.label})`,
    })
  } else if (weatherColdHands) {
    upsertItem('gloves', {
      title: 'Warm gloves & hat',
      subtitle: 'Cover hands and ears outdoors',
      source: 'weather',
      priority: metrics.feelsLikeC <= -10 ? 'high' : 'medium',
      reason: `Feels like ${metrics.feelsLikeC}°C with ${metrics.windSpeedKmh} km/h wind`,
    })
  }

  // 3. Windproof & Insulated Outerwear
  const windThreshold = prefs.windAndColdSensitive ? 15 : 22
  const tempThreshold = prefs.windAndColdSensitive ? 10 : 4
  const weatherNeedsOuterwear =
    metrics.feelsLikeC <= tempThreshold || metrics.windSpeedKmh >= windThreshold

  if (weatherNeedsOuterwear || isExposedRide || isLongOuting) {
    const triggeredByWeather =
      metrics.feelsLikeC <= 4 || metrics.windSpeedKmh >= 22
    const triggeredByPref =
      prefs.windAndColdSensitive || isExposedRide || isLongOuting

    if (triggeredByWeather || triggeredByPref) {
      const source: RecommendationSource =
        triggeredByWeather && triggeredByPref
          ? 'combined'
          : triggeredByWeather
            ? 'weather'
            : 'preference'

      const reasons: string[] = []
      if (triggeredByWeather) {
        reasons.push(
          `Feels like ${metrics.feelsLikeC}°C, ${metrics.windCardinal} wind ${metrics.windSpeedKmh} km/h`
        )
      }
      if (prefs.windAndColdSensitive) reasons.push('extra wind/cold protection')
      if (isExposedRide) {
        reasons.push(
          `${prefs.activityType === 'cycling' ? 'cycling' : 'two-wheeler'} wind exposure`
        )
      }
      if (isLongOuting) reasons.push('longer outdoor duration')

      upsertItem('outerwear', {
        title:
          metrics.feelsLikeC <= -10 || (prefs.windAndColdSensitive && metrics.feelsLikeC <= 0)
            ? 'Thermal base + windproof shell'
            : 'Wind-resistant outer jacket',
        subtitle: isExposedRide
          ? 'Blocks windchill while moving at speed'
          : 'Seals out gusts during outdoor time',
        source,
        priority: metrics.feelsLikeC <= -10 ? 'high' : 'medium',
        reason: reasons.join(' · '),
      })
    }
  }

  // 4. Dry Skin & Chapped Lips Care
  const dryColdAir = metrics.temperatureC <= 5 || metrics.humidityPct <= 45
  if (prefs.drySkinCare && dryColdAir) {
    upsertItem('skin_care', {
      title: 'Moisturizer & SPF lip balm',
      subtitle: 'Apply before stepping out into cold or dry air',
      source: 'combined',
      priority: 'low',
      reason: `Dry skin care preference + ${metrics.temperatureC}°C (${metrics.humidityPct}% humidity)`,
    })
  } else if (prefs.drySkinCare) {
    upsertItem('skin_care', {
      title: 'Hand cream & lip balm',
      subtitle: 'Keep barrier balm handy outdoors',
      source: 'preference',
      priority: 'low',
      reason: 'Selected dry skin & chapped lips precaution',
    })
  }

  // 5. Visibility & Sunset Gear
  const weatherLowVis =
    metrics.visibilityKm <= 5 || hasSnow || nearDark
  const prefVisibility =
    prefs.sunsetVisibility || isExposedRide || prefs.activityType === 'long_walk'

  if (weatherLowVis && prefVisibility) {
    upsertItem('visibility', {
      title: 'Reflective strap or bright jacket',
      subtitle: `Stay visible before ${metrics.sunsetTime} sunset and in low contrast`,
      source: 'combined',
      priority: 'high',
      reason: `Visibility ${metrics.visibilityKm} km / sunset ${metrics.sunsetTime} + visibility preference`,
    })
  } else if (weatherLowVis) {
    upsertItem('visibility', {
      title: 'Bright or reflective gear',
      subtitle: 'Increase visibility in snow, haze, or dusk',
      source: 'weather',
      priority: 'medium',
      reason: `Visibility ${metrics.visibilityKm} km, sunset ${metrics.sunsetTime}`,
    })
  } else if (prefs.sunsetVisibility || isExposedRide) {
    upsertItem('visibility', {
      title: 'High-visibility band or light',
      subtitle: `Helpful if out near ${metrics.sunsetTime} sunset`,
      source: 'preference',
      priority: 'low',
      reason: isExposedRide
        ? 'Recommended for cycling / two-wheeler traffic visibility'
        : 'Extra visibility near sunset enabled',
    })
  }

  // 6. Activity-specific extras
  if (isExposedRide && metrics.temperatureC <= 10) {
    upsertItem('riding_eye_neck', {
      title: 'Neck gaiter & clear eyewear',
      subtitle: 'Shields neck and eyes from cold headwind',
      source: metrics.windSpeedKmh >= 20 || metrics.temperatureC <= 0 ? 'combined' : 'preference',
      priority: 'medium',
      reason: `${prefs.activityType === 'cycling' ? 'Cycling' : 'Two-wheeler'} exposure at ${metrics.temperatureC}°C`,
    })
  }

  if (prefs.activityType === 'public_transport' && metrics.temperatureC <= 5) {
    upsertItem('transit_wait', {
      title: 'Ear cover or scarf for stops',
      subtitle: 'Standing still at transit stops cools you faster',
      source: metrics.feelsLikeC <= 0 ? 'combined' : 'preference',
      priority: 'low',
      reason: `Public transit waiting at ${metrics.feelsLikeC}°C feels-like`,
    })
  }

  if (isLongOuting && (metrics.feelsLikeC <= 0 || isWalking)) {
    upsertItem('outing_break', {
      title: 'Water & warm-up stop plan',
      subtitle:
        metrics.feelsLikeC <= 0
          ? 'Plan an indoor break during extended cold exposure'
          : 'Carry water for longer walks outdoors',
      source: metrics.feelsLikeC <= 0 ? 'combined' : 'preference',
      priority: 'low',
      reason: `${DURATION_OPTIONS.find((d) => d.value === prefs.outdoorDuration)?.label} outdoors at ${metrics.feelsLikeC}°C`,
    })
  }

  // Guarantee at least one practical item even in mild weather with all toggles off
  if (itemMap.size === 0) {
    upsertItem('baseline_comfort', {
      title: 'Comfortable outdoor layers',
      subtitle: 'Standard shoes and a light breathable layer',
      source: 'weather',
      priority: 'low',
      reason: `Mild ${metrics.temperatureC}°C conditions with ${metrics.visibilityKm} km visibility`,
    })
  }

  const priorityRank = { high: 0, medium: 1, low: 2 }
  const items = Array.from(itemMap.values()).sort(
    (a, b) => priorityRank[a.priority] - priorityRank[b.priority]
  )

  const activePreferenceCount = countActivePreferences(prefs)
  const summaryNote =
    activePreferenceCount === 0
      ? `Showing weather-based gear for ${metrics.locationName}. Toggle any preference above to tailor it.`
      : `Tailored with ${activePreferenceCount} active preference${
          activePreferenceCount === 1 ? '' : 's'
        } and live weather in ${metrics.locationName}.`

  return {
    items,
    summaryNote,
    activePreferenceCount,
  }
}
