const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

/**
 * Parse an Open-Meteo local ISO timestamp ("YYYY-MM-DDTHH:mm") without
 * converting through the browser's local timezone.
 */
export function parseLocalIsoParts(iso: string): {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  weekdayIndex: number
} {
  const [datePart = '2026-12-19', timePart = '00:00'] = iso.split('T')
  const [yearStr, monthStr, dayStr] = datePart.split('-')
  const [hourStr, minuteStr] = timePart.split(':')

  const year = Number(yearStr) || 2026
  const month = Number(monthStr) || 1
  const day = Number(dayStr) || 1
  const hour = Number(hourStr) || 0
  const minute = Number(minuteStr) || 0

  // Compute weekday purely from calendar Y-M-D in UTC so local browser TZ cannot shift the date
  const weekdayIndex = new Date(Date.UTC(year, month - 1, day)).getUTCDay()

  return { year, month, day, hour, minute, weekdayIndex }
}

export function formatHour12(hour24: number, minute = 0, includeMinutes = false): string {
  const period = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  if (!includeMinutes) {
    return `${hour12} ${period}`
  }
  const minPadded = String(minute).padStart(2, '0')
  return `${hour12}:${minPadded} ${period}`
}

export function formatObservedTimestamp(iso: string): string {
  const { month, day, hour, minute, weekdayIndex } = parseLocalIsoParts(iso)
  const dayName = WEEKDAYS_SHORT[weekdayIndex]
  const monthName = MONTHS_SHORT[month - 1] ?? 'Dec'
  return `${dayName}, ${monthName} ${day} · ${formatHour12(hour, minute, true)}`
}

export function formatDateEyebrow(iso: string): string {
  const { month, day, weekdayIndex } = parseLocalIsoParts(iso)
  const dayName = WEEKDAYS_LONG[weekdayIndex]
  const monthName = MONTHS_LONG[month - 1] ?? 'December'
  return `${dayName}, ${monthName} ${day}`
}

/** Convert wind direction degrees (0-360) to 8-point cardinal label. */
export function degreesToCardinal(deg: number): string {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const normalized = ((deg % 360) + 360) % 360
  const index = Math.round(normalized / 45) % 8
  return directions[index]
}

/** Map Open-Meteo WMO weather interpretation codes to clear condition labels. */
export function getConditionLabel(code: number): string {
  if (code === 0) return 'Clear sky'
  if (code === 1) return 'Mainly clear'
  if (code === 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code === 45 || code === 48) return 'Foggy'
  if (code >= 51 && code <= 55) return 'Drizzle'
  if (code === 56 || code === 57) return 'Freezing drizzle'
  if (code === 61) return 'Light rain'
  if (code === 63) return 'Moderate rain'
  if (code === 65) return 'Heavy rain'
  if (code === 66 || code === 67) return 'Freezing rain'
  if (code === 71) return 'Light snow'
  if (code === 73) return 'Moderate snow'
  if (code === 75) return 'Heavy snow'
  if (code === 77) return 'Snow grains'
  if (code >= 80 && code <= 82) return 'Rain showers'
  if (code === 85) return 'Light snow showers'
  if (code === 86) return 'Heavy snow showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Cloudy'
}

export function formatVisibilityKm(meters: number): number {
  const km = meters / 1000
  if (km < 1) return Math.round(km * 10) / 10
  return Math.round(km)
}

export function formatSnowCm(cm: number): number {
  if (cm <= 0) return 0
  if (cm < 1) return Math.round(cm * 10) / 10
  return Math.round(cm * 10) / 10
}
