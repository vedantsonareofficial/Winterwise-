import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { SAMPLE_WEATHER_VIEW } from '../data/sampleWeather'
import {
  DEFAULT_LOCATION,
  fetchOpenMeteoWeather,
  isAwsBackendConfigured,
} from '../services/weatherService'
import type { Location, StitchWeatherViewModel } from '../types/weather'
import { validateCoordinates } from '../utils/locationValidation'
import { validateWeatherViewModel } from '../utils/openMeteoMapper'
import {
  WEATHER_POLL_INTERVAL_MS,
  WeatherHttpError,
  WeatherPollingController,
  formatLocalClockTime,
  isAbortError,
  type WeatherDataStatus,
} from '../utils/weatherReliability'

const LOCATION_STORAGE_KEY = 'winterwise.location.v1'
const WEATHER_CACHE_STORAGE_KEY = 'winterwise.weatherCache.v1'

interface CachedWeatherEntry {
  locationKey: string
  weather: StitchWeatherViewModel
  lastUpdatedLabel: string
}

function getLocationKey(loc: Location): string {
  return `${loc.latitude.toFixed(4)},${loc.longitude.toFixed(4)}`
}

function loadSavedLocation(): Location {
  try {
    const raw = window.localStorage.getItem(LOCATION_STORAGE_KEY)
    if (!raw) return DEFAULT_LOCATION
    const parsed = JSON.parse(raw) as Partial<Location>
    if (
      typeof parsed.name === 'string' &&
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number'
    ) {
      const check = validateCoordinates(parsed.latitude, parsed.longitude)
      if (!check.valid) return DEFAULT_LOCATION
      return {
        id: parsed.id,
        name: parsed.name,
        latitude: check.latitude,
        longitude: check.longitude,
        country: parsed.country ?? '',
        admin1: parsed.admin1,
        timezone: parsed.timezone ?? 'auto',
      }
    }
    return DEFAULT_LOCATION
  } catch {
    return DEFAULT_LOCATION
  }
}

function loadCachedWeather(loc: Location): CachedWeatherEntry | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedWeatherEntry>
    if (
      parsed.locationKey !== getLocationKey(loc) ||
      typeof parsed.lastUpdatedLabel !== 'string'
    ) {
      return null
    }
    const validated = validateWeatherViewModel(parsed.weather)
    if (validated.isSampleFallback) return null
    return {
      locationKey: parsed.locationKey,
      weather: validated,
      lastUpdatedLabel: parsed.lastUpdatedLabel,
    }
  } catch {
    return null
  }
}

function saveCachedWeather(entry: CachedWeatherEntry): void {
  try {
    window.localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(entry))
  } catch {
    // Ignore storage quota errors
  }
}

interface WeatherContextValue {
  location: Location
  weather: StitchWeatherViewModel | null
  status: WeatherDataStatus
  isLoading: boolean
  isRefreshing: boolean
  error: string | null
  lastUpdatedLabel: string | null
  selectLocation: (next: Location) => void
  refreshWeather: () => void
  useSamplePreview: () => void
  useBrowserLocation: () => Promise<void>
}

const WeatherContext = createContext<WeatherContextValue | null>(null)

export function WeatherProvider({ children }: { children: ReactNode }) {
  const initialLocationRef = useRef<Location | null>(null)
  if (!initialLocationRef.current) {
    initialLocationRef.current = loadSavedLocation()
  }
  const initialCacheRef = useRef<CachedWeatherEntry | null | undefined>(undefined)
  if (initialCacheRef.current === undefined) {
    initialCacheRef.current = loadCachedWeather(initialLocationRef.current)
  }

  const [location, setLocation] = useState<Location>(initialLocationRef.current)
  const [weather, setWeather] = useState<StitchWeatherViewModel | null>(
    initialCacheRef.current ? initialCacheRef.current.weather : null
  )
  const [status, setStatus] = useState<WeatherDataStatus>(
    initialCacheRef.current ? 'stale' : 'loading'
  )
  const [isLoading, setIsLoading] = useState<boolean>(!initialCacheRef.current)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(
    Boolean(initialCacheRef.current)
  )
  const [error, setError] = useState<string | null>(null)
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string | null>(
    initialCacheRef.current ? initialCacheRef.current.lastUpdatedLabel : null
  )

  const validLocationKeyRef = useRef<string | null>(
    initialCacheRef.current ? initialCacheRef.current.locationKey : null
  )
  const activeRequestIdRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)
  const pollingRef = useRef<WeatherPollingController | null>(null)
  const locationRef = useRef<Location>(location)
  locationRef.current = location
  const lastUpdatedRef = useRef<string | null>(lastUpdatedLabel)
  lastUpdatedRef.current = lastUpdatedLabel

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location))
    } catch {
      // Ignore storage errors
    }
  }, [location])

  const executeFetch = useCallback(
    async (targetLocation: Location, mode: 'initial' | 'manual' | 'poll') => {
      const targetKey = getLocationKey(targetLocation)
      const cachedForTarget =
        validLocationKeyRef.current === targetKey
          ? null
          : loadCachedWeather(targetLocation)

      if (cachedForTarget && mode === 'initial') {
        validLocationKeyRef.current = targetKey
        setWeather(cachedForTarget.weather)
        setLastUpdatedLabel(cachedForTarget.lastUpdatedLabel)
      }

      const hasValidForCurrentLocation =
        validLocationKeyRef.current === targetKey || Boolean(cachedForTarget)

      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller

      const requestId = activeRequestIdRef.current + 1
      activeRequestIdRef.current = requestId

      if (hasValidForCurrentLocation) {
        setIsRefreshing(true)
        setIsLoading(false)
      } else {
        setIsLoading(true)
        setIsRefreshing(false)
        setStatus('loading')
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (activeRequestIdRef.current === requestId) {
          setIsLoading(false)
          setIsRefreshing(false)
          setStatus('offline')
          setError(
            hasValidForCurrentLocation
              ? `Offline — showing last update from ${
                  cachedForTarget?.lastUpdatedLabel ?? lastUpdatedRef.current ?? 'earlier'
                }.`
              : 'You are offline. Weather updates will resume automatically when reconnected.'
          )
        }
        return
      }

      try {
        const live = await fetchOpenMeteoWeather(targetLocation, controller.signal)
        if (
          controller.signal.aborted ||
          activeRequestIdRef.current !== requestId
        ) {
          return
        }

        const nowLabel = formatLocalClockTime(new Date())
        const enrichedLive: StitchWeatherViewModel = {
          ...live,
          sourceLabel: isAwsBackendConfigured()
            ? `AWS Lambda + Open-Meteo · Updated ${nowLabel}`
            : `Live Open-Meteo data · Updated ${nowLabel}`,
          isSampleFallback: false,
        }

        validLocationKeyRef.current = targetKey
        setWeather(enrichedLive)
        setLastUpdatedLabel(nowLabel)
        setStatus('live')
        setError(null)
        saveCachedWeather({
          locationKey: targetKey,
          weather: enrichedLive,
          lastUpdatedLabel: nowLabel,
        })
        pollingRef.current?.markSuccess()
      } catch (err) {
        if (
          controller.signal.aborted ||
          isAbortError(err) ||
          activeRequestIdRef.current !== requestId
        ) {
          return
        }

        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false
        const message =
          err instanceof Error ? err.message : 'Unable to reach weather service.'

        const rateLimitCooldown =
          err instanceof WeatherHttpError && err.status === 429
            ? Math.max(err.retryAfterMs ?? 90_000, 90_000)
            : undefined
        pollingRef.current?.markFailure(rateLimitCooldown)

        if (hasValidForCurrentLocation) {
          setStatus(isOffline ? 'offline' : 'stale')
          setError(
            isOffline
              ? `Offline — showing last update from ${lastUpdatedRef.current ?? 'earlier'}.`
              : `Refresh failed (${message}). Showing data from ${lastUpdatedRef.current ?? 'earlier'}.`
          )
        } else {
          setStatus(isOffline ? 'offline' : 'error')
          setError(`Live weather unavailable (${message}).`)
        }
      } finally {
        if (activeRequestIdRef.current === requestId) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    },
    []
  )

  const executeFetchRef = useRef(executeFetch)
  executeFetchRef.current = executeFetch

  useEffect(() => {
    void executeFetchRef.current(location, 'initial')
  }, [location])

  useEffect(() => {
    const controller = new WeatherPollingController({
      intervalMs: WEATHER_POLL_INTERVAL_MS,
      isVisible: () =>
        typeof document === 'undefined' ||
        document.visibilityState === 'visible',
      isOnline: () =>
        typeof navigator === 'undefined' || navigator.onLine !== false,
      onPoll: () => executeFetchRef.current(locationRef.current, 'poll'),
    })

    pollingRef.current = controller
    controller.start()

    function onVisibilityChange() {
      controller.handleVisibilityChange()
    }

    function onOnline() {
      controller.handleOnlineChange()
    }

    function onOffline() {
      controller.handleOnlineChange()
      setStatus('offline')
      setError('Offline — periodic refresh paused until reconnected.')
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      controller.dispose()
      pollingRef.current = null
      abortControllerRef.current?.abort()
    }
  }, [])

  const selectLocation = useCallback((next: Location) => {
    const check = validateCoordinates(next.latitude, next.longitude)
    if (!check.valid) {
      setError(check.error)
      return
    }
    setLocation({
      ...next,
      latitude: check.latitude,
      longitude: check.longitude,
    })
  }, [])

  const refreshWeather = useCallback(() => {
    void executeFetchRef.current(locationRef.current, 'manual')
  }, [])

  const useSamplePreview = useCallback(() => {
    validLocationKeyRef.current = null
    setWeather({
      ...SAMPLE_WEATHER_VIEW,
      locationName: locationRef.current.name,
      sourceLabel: 'Sample preview data · Not live weather',
      isSampleFallback: true,
    })
    setStatus('sample')
    setError(null)
  }, [])

  const useBrowserLocation = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported in this browser.'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({
            name: 'My Location',
            latitude: Math.round(pos.coords.latitude * 10000) / 10000,
            longitude: Math.round(pos.coords.longitude * 10000) / 10000,
            country: '',
            timezone: 'auto',
          })
          resolve()
        },
        (geoErr) => {
          reject(new Error(geoErr.message || 'Location permission denied.'))
        },
        { timeout: 8000 }
      )
    })
  }, [])

  return (
    <WeatherContext.Provider
      value={{
        location,
        weather,
        status,
        isLoading,
        isRefreshing,
        error,
        lastUpdatedLabel,
        selectLocation,
        refreshWeather,
        useSamplePreview,
        useBrowserLocation,
      }}
    >
      {children}
    </WeatherContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWeather(): WeatherContextValue {
  const ctx = useContext(WeatherContext)
  if (!ctx) {
    throw new Error('useWeather must be used inside a WeatherProvider')
  }
  return ctx
}
