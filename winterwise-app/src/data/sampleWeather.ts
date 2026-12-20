import { evaluateEnvironmentalRecommendations } from '../services/recommendationService'
import type { StitchWeatherViewModel, WeatherMetrics } from '../types/weather'

const SAMPLE_METRICS: WeatherMetrics = {
  locationName: 'Minneapolis',
  observedAtLabel: 'Sat, Dec 19 · 9:40 AM',
  dateEyebrow: 'Saturday, December 19',
  temperatureC: -8,
  condition: 'Light snow',
  conditionCode: 71,
  feelsLikeC: -15,
  windCardinal: 'NW',
  windDirectionDeg: 315,
  windSpeedKmh: 24,
  snowNextHourCm: 1,
  visibilityKm: 3,
  humidityPct: 83,
  sunsetTime: '4:33 PM',
  hourly: [
    {
      timeIso: '2026-12-19T10:00',
      timeLabel: '10 AM',
      airTemp: -10,
      feelsLike: -15,
      snowfallCm: 0.5,
      precipitationMm: 0.5,
      visibilityKm: 3,
      weatherCode: 71,
    },
    {
      timeIso: '2026-12-19T12:00',
      timeLabel: '12 PM',
      airTemp: -7,
      feelsLike: -12,
      snowfallCm: 0.5,
      precipitationMm: 0.5,
      visibilityKm: 4,
      weatherCode: 71,
    },
    {
      timeIso: '2026-12-19T14:00',
      timeLabel: '2 PM',
      airTemp: -6,
      feelsLike: -10,
      snowfallCm: 0,
      precipitationMm: 0,
      visibilityKm: 8,
      weatherCode: 3,
      isWarmest: true,
    },
    {
      timeIso: '2026-12-19T16:00',
      timeLabel: '4 PM',
      airTemp: -7,
      feelsLike: -12,
      snowfallCm: 0,
      precipitationMm: 0,
      visibilityKm: 10,
      weatherCode: 2,
    },
    {
      timeIso: '2026-12-19T18:00',
      timeLabel: '6 PM',
      airTemp: -9,
      feelsLike: -16,
      snowfallCm: 0,
      precipitationMm: 0,
      visibilityKm: 10,
      weatherCode: 1,
    },
  ],
  warmestSummary: {
    timeLabel: '2 PM',
    feelsLikeC: -10,
  },
  restOfToday: [
    {
      id: 'snow',
      icon: 'snow',
      title: 'Light snow',
      subtitle: 'Through early afternoon',
      value: '1 cm by 11 AM',
    },
    {
      id: 'sunset',
      icon: 'sunset',
      title: 'Sunset',
      subtitle: 'Plan to be back before dark',
      value: '4:33 PM',
    },
  ],
}

const SAMPLE_ADVICE = evaluateEnvironmentalRecommendations(SAMPLE_METRICS)

/**
 * Exact baseline view-model matching Project Winterwise Design.pdf.
 * Used as the initial placeholder while live Open-Meteo data loads
 * (or clearly labeled fallback if offline).
 */
export const SAMPLE_WEATHER_VIEW: StitchWeatherViewModel = {
  ...SAMPLE_METRICS,
  ...SAMPLE_ADVICE,
  sourceLabel: 'Sample weather data · All times local',
  isSampleFallback: true,
}
