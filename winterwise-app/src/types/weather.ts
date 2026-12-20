// Core location and weather types for Open-Meteo + Stitch UI

export interface Location {
  id?: number
  name: string
  latitude: number
  longitude: number
  country: string
  admin1?: string
  timezone: string
}

export interface HourlyPoint {
  timeIso: string
  timeLabel: string
  airTemp: number
  feelsLike: number
  snowfallCm: number
  precipitationMm: number
  visibilityKm: number
  weatherCode: number
  isWarmest?: boolean
}

export interface ChecklistItem {
  id: string
  title: string
  subtitle: string
  defaultChecked: boolean
  reason?: string
}

export interface TriggeredRule {
  id: string
  label: string
  severity: 'high' | 'medium' | 'low'
  condition: string
  observed: string
}

export interface PrecautionBanner {
  title: string
  summary: string
  severity: 'high' | 'medium' | 'low'
  ruleId: string
  reasoning: string
}

export interface RestOfTodayItem {
  id: string
  icon: 'snow' | 'sunset'
  title: string
  subtitle: string
  value: string
}

export interface WeatherMetrics {
  locationName: string
  observedAtLabel: string
  dateEyebrow: string
  temperatureC: number
  condition: string
  conditionCode: number
  feelsLikeC: number
  windCardinal: string
  windDirectionDeg: number
  windSpeedKmh: number
  snowNextHourCm: number
  visibilityKm: number
  humidityPct: number
  sunsetTime: string
  hourly: HourlyPoint[]
  warmestSummary: {
    timeLabel: string
    feelsLikeC: number
  }
  restOfToday: RestOfTodayItem[]
}

export interface StitchWeatherViewModel extends WeatherMetrics {
  todayPrecaution: PrecautionBanner
  preparePrecaution: PrecautionBanner
  checklist: ChecklistItem[]
  prepareTip: string
  triggeredRules: TriggeredRule[]
  sourceLabel: string
  isSampleFallback?: boolean
}

// Legacy/service interfaces preserved for compatibility
export interface WeatherData {
  temperature: number
  feelsLike: number
  condition: string
  conditionCode: number
  location: string
  humidity: number
  windSpeed: number
  precipitation: number
  timestamp: Date
}

export interface ForecastDay {
  date: string
  tempMax: number
  tempMin: number
  condition: string
  precipitation: number
  windSpeed: number
}

export interface WeatherForecast {
  current: WeatherData
  forecast: ForecastDay[]
}

export interface Recommendation {
  id: string
  type: 'clothing' | 'activity' | 'safety' | 'health'
  icon: string
  title: string
  description: string
  priority: 'high' | 'medium' | 'low'
  reasoning: string
}
