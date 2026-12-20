import type {
  ChecklistItem,
  PrecautionBanner,
  Recommendation,
  TriggeredRule,
  WeatherData,
  WeatherMetrics,
} from '../types/weather'

export interface EnvironmentalAdvice {
  todayPrecaution: PrecautionBanner
  preparePrecaution: PrecautionBanner
  checklist: ChecklistItem[]
  prepareTip: string
  triggeredRules: TriggeredRule[]
}

const FREEZING_PRECIP_CODES = new Set([56, 57, 66, 67])
const RAIN_CODES = new Set([51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99])

function parseMinutesFrom12h(timeStr: string): number | null {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(timeStr.trim())
  if (!match) return null
  let hour = Number(match[1]) % 12
  const minute = Number(match[2])
  if (match[3].toUpperCase() === 'PM') hour += 12
  return hour * 60 + minute
}

function isNearOrAfterSunset(observedAtLabel: string, sunsetTime: string): boolean {
  const timePart = observedAtLabel.split('·')[1]
  if (!timePart) return false
  const currentMinutes = parseMinutesFrom12h(timePart)
  const sunsetMinutes = parseMinutesFrom12h(sunsetTime)
  if (currentMinutes === null || sunsetMinutes === null) return false
  return currentMinutes >= sunsetMinutes - 60
}

/**
 * Evaluate deterministic, transparent environmental rules from live weather metrics.
 * Every precaution and checklist recommendation includes the exact threshold and observed input.
 */
export function evaluateEnvironmentalRecommendations(
  metrics: WeatherMetrics
): EnvironmentalAdvice {
  const triggeredRules: TriggeredRule[] = []

  const hasSnowCondition = metrics.condition.toLowerCase().includes('snow')
  const hasFreezingPrecip = FREEZING_PRECIP_CODES.has(metrics.conditionCode)
  const hasRainCondition = RAIN_CODES.has(metrics.conditionCode)
  const upcomingPrecipMm = metrics.hourly.reduce(
    (sum, pt) => sum + (pt.precipitationMm ?? 0),
    0
  )
  const upcomingSnowCm = metrics.hourly.reduce(
    (sum, pt) => sum + (pt.snowfallCm ?? 0),
    0
  )
  const nearDark = isNearOrAfterSunset(metrics.observedAtLabel, metrics.sunsetTime)

  const isExtremeCold = metrics.feelsLikeC <= -20 || metrics.temperatureC <= -18
  const isIceRisk =
    hasFreezingPrecip ||
    (metrics.temperatureC <= 1 &&
      (metrics.snowNextHourCm > 0 ||
        upcomingSnowCm > 0 ||
        hasSnowCondition ||
        metrics.humidityPct >= 75 ||
        metrics.temperatureC <= 0))
  const isLowVisibility = metrics.visibilityKm <= 2 || metrics.snowNextHourCm >= 2
  const isStrongWind = metrics.windSpeedKmh >= 30
  const isCold = metrics.temperatureC <= 8

  if (isExtremeCold) {
    triggeredRules.push({
      id: 'extreme-cold',
      label: 'Extreme cold / frostbite risk',
      severity: 'high',
      condition: 'Feels like ≤ -20°C or air temp ≤ -18°C',
      observed: `Feels like ${metrics.feelsLikeC}°C, air ${metrics.temperatureC}°C`,
    })
  }

  if (hasFreezingPrecip) {
    triggeredRules.push({
      id: 'freezing-precip',
      label: 'Freezing precipitation glaze',
      severity: 'high',
      condition: 'WMO code 56, 57, 66, or 67 (freezing drizzle/rain)',
      observed: `${metrics.condition} (code ${metrics.conditionCode})`,
    })
  } else if (isIceRisk) {
    triggeredRules.push({
      id: 'ice-surface',
      label: 'Icy sidewalk & refreeze risk',
      severity: 'high',
      condition: 'Air temp ≤ 1°C with snow, moisture, or humidity ≥ 75%',
      observed: `${metrics.temperatureC}°C, humidity ${metrics.humidityPct}%, next-hour snow ${metrics.snowNextHourCm} cm`,
    })
  }

  if (isLowVisibility) {
    triggeredRules.push({
      id: 'low-visibility',
      label: 'Reduced outdoor visibility',
      severity: 'high',
      condition: 'Visibility ≤ 2 km or snowfall ≥ 2 cm/hr',
      observed: `Visibility ${metrics.visibilityKm} km, next-hour snow ${metrics.snowNextHourCm} cm`,
    })
  }

  if (isStrongWind) {
    triggeredRules.push({
      id: 'strong-wind',
      label: 'Strong wind chill factor',
      severity: 'medium',
      condition: 'Wind speed ≥ 30 km/h',
      observed: `${metrics.windCardinal} ${metrics.windSpeedKmh} km/h (feels like ${metrics.feelsLikeC}°C)`,
    })
  }

  if (isCold && !isExtremeCold) {
    triggeredRules.push({
      id: 'cold-layering',
      label: 'Cold weather layering',
      severity: metrics.feelsLikeC <= -10 ? 'medium' : 'low',
      condition: 'Air temp ≤ 8°C',
      observed: `Air ${metrics.temperatureC}°C, feels like ${metrics.feelsLikeC}°C`,
    })
  }

  if (triggeredRules.length === 0) {
    triggeredRules.push({
      id: 'mild-conditions',
      label: 'Mild outdoor conditions',
      severity: 'low',
      condition: 'Air temp > 8°C, wind < 30 km/h, visibility > 2 km',
      observed: `${metrics.temperatureC}°C, ${metrics.condition}, wind ${metrics.windSpeedKmh} km/h`,
    })
  }

  // Select top priority precaution for Today & Prepare banners
  let todayPrecaution: PrecautionBanner
  let preparePrecaution: PrecautionBanner
  let prepareTip: string

  if (isExtremeCold) {
    const reasoning = `Triggered by feels like ${metrics.feelsLikeC}°C (threshold ≤ -20°C) or air temperature ${metrics.temperatureC}°C (≤ -18°C).`
    todayPrecaution = {
      title: 'Extreme cold warning',
      summary: `Feels like ${metrics.feelsLikeC}°C — cover all exposed skin and limit time outdoors.`,
      severity: 'high',
      ruleId: 'extreme-cold',
      reasoning,
    }
    preparePrecaution = {
      title: 'Protect exposed skin',
      summary: `Wind chill brings feels-like down to ${metrics.feelsLikeC}°C. Limit outdoor exposure and take warm-up breaks.`,
      severity: 'high',
      ruleId: 'extreme-cold',
      reasoning,
    }
    prepareTip = 'If fingers, toes, or cheeks go numb or pale, head indoors immediately to warm up.'
  } else if (hasFreezingPrecip) {
    const reasoning = `Triggered by freezing precipitation weather code ${metrics.conditionCode} (${metrics.condition}).`
    todayPrecaution = {
      title: 'Freezing rain ice hazard',
      summary: 'Glaze ice can form rapidly on sidewalks, steps, and roadways.',
      severity: 'high',
      ruleId: 'freezing-precip',
      reasoning,
    }
    preparePrecaution = {
      title: 'Watch for black ice',
      summary: 'Take shorter steps on untreated paths and use handrails on steps.',
      severity: 'high',
      ruleId: 'freezing-precip',
      reasoning,
    }
    prepareTip = 'Test footing before stepping onto stairs or shaded driveways, and head indoors if fingers go numb.'
  } else if (isIceRisk) {
    const reasoning = `Triggered by ${metrics.temperatureC}°C (≤ 1°C) with ${metrics.humidityPct}% humidity and ${metrics.snowNextHourCm} cm next-hour snow.`
    todayPrecaution = {
      title: 'Watch for icy sidewalks',
      summary: 'Wear shoes with good grip and slow down on steps and shaded paths.',
      severity: 'high',
      ruleId: 'ice-surface',
      reasoning,
    }
    preparePrecaution = {
      title: 'Watch for ice',
      summary: 'Take shorter steps on icy sidewalks and use handrails on steps.',
      severity: 'high',
      ruleId: 'ice-surface',
      reasoning,
    }
    prepareTip = 'If fingers or toes go numb, head indoors to warm up.'
  } else if (isLowVisibility) {
    const reasoning = `Triggered by ${metrics.visibilityKm} km visibility (≤ 2 km) or ${metrics.snowNextHourCm} cm/hr snowfall.`
    todayPrecaution = {
      title: 'Low visibility outdoors',
      summary: `Visibility is ${metrics.visibilityKm} km — wear high-contrast gear and stay alert near traffic.`,
      severity: 'high',
      ruleId: 'low-visibility',
      reasoning,
    }
    preparePrecaution = {
      title: 'Stay visible outside',
      summary: `Visibility is limited to ${metrics.visibilityKm} km. Choose bright outer layers on walks.`,
      severity: 'high',
      ruleId: 'low-visibility',
      reasoning,
    }
    prepareTip = 'Stick to well-lit walkways and allow extra crossing time in reduced visibility.'
  } else if (isStrongWind) {
    const reasoning = `Triggered by ${metrics.windCardinal} wind at ${metrics.windSpeedKmh} km/h (≥ 30 km/h).`
    todayPrecaution = {
      title: 'Strong wind advisory',
      summary: `${metrics.windCardinal} wind at ${metrics.windSpeedKmh} km/h makes it feel like ${metrics.feelsLikeC}°C.`,
      severity: 'medium',
      ruleId: 'strong-wind',
      reasoning,
    }
    preparePrecaution = {
      title: 'Block the wind',
      summary: `Gusts around ${metrics.windSpeedKmh} km/h cut through thin fabrics — wear a windproof shell.`,
      severity: 'medium',
      ruleId: 'strong-wind',
      reasoning,
    }
    prepareTip = 'Avoid exposed bridges or open hills during strong gusts and secure loose gear.'
  } else if (isCold) {
    const reasoning = `Triggered by air temperature ${metrics.temperatureC}°C (≤ 8°C) with feels like ${metrics.feelsLikeC}°C.`
    todayPrecaution = {
      title: 'Chilly outdoor conditions',
      summary: `Feels like ${metrics.feelsLikeC}°C with ${metrics.windCardinal} wind at ${metrics.windSpeedKmh} km/h — dress in layers.`,
      severity: 'low',
      ruleId: 'cold-layering',
      reasoning,
    }
    preparePrecaution = {
      title: 'Dress for cool air',
      summary: `Temperatures around ${metrics.temperatureC}°C cool down quickly after sunset (${metrics.sunsetTime}).`,
      severity: 'low',
      ruleId: 'cold-layering',
      reasoning,
    }
    prepareTip = 'Layering lets you adjust warmth easily if the wind picks up.'
  } else {
    const reasoning = `No winter hazards triggered: ${metrics.temperatureC}°C, ${metrics.windSpeedKmh} km/h wind, ${metrics.visibilityKm} km visibility.`
    todayPrecaution = {
      title: 'Clear outdoor conditions',
      summary: `${metrics.temperatureC}°C and ${metrics.condition.toLowerCase()} with ${metrics.visibilityKm} km visibility.`,
      severity: 'low',
      ruleId: 'mild-conditions',
      reasoning,
    }
    preparePrecaution = {
      title: 'No winter hazards active',
      summary: 'Paths look clear of ice and snow. Standard outdoor gear is suitable.',
      severity: 'low',
      ruleId: 'mild-conditions',
      reasoning,
    }
    prepareTip = `Plan outdoor time with sunset at ${metrics.sunsetTime} in mind.`
  }

  // Build 4 transparent, condition-matched checklist items
  const footwearItem: ChecklistItem = isIceRisk || hasFreezingPrecip
    ? {
        id: 'boots',
        title: 'Boots with good grip',
        subtitle: 'For icy sidewalks and steps',
        defaultChecked: true,
        reason: `Air ${metrics.temperatureC}°C ≤ 1°C with moisture/snow increases slip risk`,
      }
    : hasRainCondition || upcomingPrecipMm >= 0.5
      ? {
          id: 'boots',
          title: 'Water-resistant footwear',
          subtitle: 'For wet sidewalks and puddles',
          defaultChecked: false,
          reason: `${metrics.condition} or upcoming rain (${Math.round(upcomingPrecipMm * 10) / 10} mm)`,
        }
      : {
          id: 'boots',
          title: 'Comfortable walking shoes',
          subtitle: 'Dry paths with clear traction',
          defaultChecked: false,
          reason: `${metrics.temperatureC}°C > 1°C and 0 cm snow expected`,
        }

  const layersItem: ChecklistItem =
    metrics.feelsLikeC <= -20
      ? {
          id: 'layers',
          title: 'Insulated thermal layers',
          subtitle: 'Base layer plus windproof winter coat',
          defaultChecked: false,
          reason: `Feels like ${metrics.feelsLikeC}°C ≤ -20°C`,
        }
      : metrics.feelsLikeC <= 2 || metrics.windSpeedKmh >= 20
        ? {
            id: 'layers',
            title: 'Warm layers',
            subtitle: 'Wear a windproof outer layer',
            defaultChecked: false,
            reason: `Feels like ${metrics.feelsLikeC}°C ≤ 2°C or wind ${metrics.windSpeedKmh} km/h ≥ 20 km/h`,
          }
        : metrics.temperatureC <= 12
          ? {
              id: 'layers',
              title: 'Light jacket or fleece',
              subtitle: 'Comfortable layer for cool air',
              defaultChecked: false,
              reason: `Air temperature ${metrics.temperatureC}°C ≤ 12°C`,
            }
          : {
              id: 'layers',
              title: 'Breathable light layer',
              subtitle: 'Easy to adjust outdoors',
              defaultChecked: false,
              reason: `Mild air temperature (${metrics.temperatureC}°C)`,
            }

  const extremitiesItem: ChecklistItem =
    metrics.feelsLikeC <= 0 || metrics.windSpeedKmh >= 20
      ? {
          id: 'extremities',
          title: 'Gloves, hat and scarf',
          subtitle: 'Cover exposed skin in the wind',
          defaultChecked: false,
          reason: `Feels like ${metrics.feelsLikeC}°C ≤ 0°C or wind ${metrics.windSpeedKmh} km/h ≥ 20 km/h`,
        }
      : metrics.temperatureC <= 12
        ? {
            id: 'extremities',
            title: 'Light gloves or beanie',
            subtitle: 'Extra comfort in shaded areas',
            defaultChecked: false,
            reason: `Cool air temperature (${metrics.temperatureC}°C ≤ 12°C)`,
          }
        : {
            id: 'extremities',
            title: 'Water & sun protection',
            subtitle: 'Stay hydrated during your walk',
            defaultChecked: false,
            reason: `Mild ${metrics.temperatureC}°C conditions without wind chill risk`,
          }

  const visibilityItem: ChecklistItem =
    metrics.visibilityKm <= 5 ||
    metrics.snowNextHourCm > 0 ||
    hasSnowCondition ||
    nearDark
      ? {
          id: 'visibility',
          title: 'Bright or reflective gear',
          subtitle: 'Stay visible in snow and after dark',
          defaultChecked: false,
          reason: `Visibility ${metrics.visibilityKm} km (≤ 5 km), snow ${metrics.snowNextHourCm} cm, or near sunset (${metrics.sunsetTime})`,
        }
      : {
          id: 'visibility',
          title: `Back before ${metrics.sunsetTime}`,
          subtitle: `Clear ${metrics.visibilityKm} km daytime visibility`,
          defaultChecked: false,
          reason: `Good visibility (${metrics.visibilityKm} km > 5 km) before ${metrics.sunsetTime} sunset`,
        }

  return {
    todayPrecaution,
    preparePrecaution,
    checklist: [footwearItem, layersItem, extremitiesItem, visibilityItem],
    prepareTip,
    triggeredRules,
  }
}

/**
 * Legacy recommendation list helper preserved for compatibility.
 */
export function generateRecommendations(weather: WeatherData): Recommendation[] {
  const recommendations: Recommendation[] = []

  if (weather.temperature <= -15) {
    recommendations.push({
      id: 'extreme-cold',
      type: 'clothing',
      icon: '🥶',
      title: 'Extreme Cold Warning',
      description: 'Wear multiple layers, insulated coat, and cover all exposed skin',
      priority: 'high',
      reasoning: `Temperature is ${weather.temperature}°C, which poses risk of frostbite within minutes`,
    })
  } else if (weather.temperature <= -5) {
    recommendations.push({
      id: 'very-cold',
      type: 'clothing',
      icon: '🧥',
      title: 'Dress Very Warmly',
      description: 'Heavy winter coat, gloves, hat, and scarf recommended',
      priority: 'high',
      reasoning: `Temperature is ${weather.temperature}°C, requiring substantial insulation`,
    })
  } else if (weather.temperature <= 0) {
    recommendations.push({
      id: 'cold',
      type: 'clothing',
      icon: '🧣',
      title: 'Bundle Up',
      description: 'Wear warm layers, hat and gloves',
      priority: 'medium',
      reasoning: `Temperature is ${weather.temperature}°C, at or below freezing point`,
    })
  }

  if (weather.windSpeed >= 30) {
    const windChill = Math.round(weather.temperature - weather.windSpeed * 0.3)
    recommendations.push({
      id: 'high-wind',
      type: 'safety',
      icon: '💨',
      title: 'Strong Wind Warning',
      description: 'Avoid exposed areas, secure loose objects',
      priority: 'high',
      reasoning: `Wind speed of ${weather.windSpeed} km/h creates wind chill of approximately ${windChill}°C`,
    })
  }

  if (weather.humidity > 80 && weather.temperature <= 0) {
    recommendations.push({
      id: 'ice-warning',
      type: 'safety',
      icon: '⚠️',
      title: 'Icy Conditions',
      description: 'Roads and sidewalks may be slippery',
      priority: 'high',
      reasoning: `High humidity (${weather.humidity}%) combined with sub-zero temperature (${weather.temperature}°C) creates ice formation risk`,
    })
  }

  if (weather.condition.toLowerCase().includes('snow')) {
    recommendations.push({
      id: 'snow-driving',
      type: 'safety',
      icon: '🚗',
      title: 'Winter Driving Caution',
      description: 'Reduce speed, increase following distance, clear all windows',
      priority: 'medium',
      reasoning: `Snowy conditions detected: "${weather.condition}" reduces visibility and traction`,
    })
  }

  return recommendations
}

export function sortRecommendations(recommendations: Recommendation[]): Recommendation[] {
  const priorityOrder = { high: 0, medium: 1, low: 2 }
  return [...recommendations].sort(
    (a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]
  )
}
