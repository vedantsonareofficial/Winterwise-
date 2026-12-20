export type WeatherDataStatus =
  | 'loading'
  | 'live'
  | 'stale'
  | 'offline'
  | 'error'
  | 'sample'

export const WEATHER_POLL_INTERVAL_MS = 60_000
export const MAX_TRANSIENT_RETRIES = 2

export class WeatherHttpError extends Error {
  readonly status: number
  readonly retryAfterMs: number | null
  readonly isTransient: boolean

  constructor(
    status: number,
    message: string,
    retryAfterMs: number | null = null
  ) {
    super(message)
    this.name = 'WeatherHttpError'
    this.status = status
    this.retryAfterMs = retryAfterMs
    this.isTransient = status === 429 || status >= 500 || status === 408
  }
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const record = err as { name?: string; code?: string }
  return (
    record.name === 'AbortError' ||
    record.name === 'CanceledError' ||
    record.code === 'ERR_CANCELED'
  )
}

export function parseRetryAfterHeader(value: unknown): number | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null

  const seconds = Number(trimmed)
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 300_000)
  }

  const parsedDate = Date.parse(trimmed)
  if (Number.isFinite(parsedDate)) {
    const delta = parsedDate - Date.now()
    return delta > 0 ? Math.min(delta, 300_000) : 0
  }

  return null
}

export function isTransientWeatherError(err: unknown): boolean {
  if (isAbortError(err)) return false
  if (err instanceof WeatherHttpError) return err.isTransient

  if (err && typeof err === 'object') {
    const maybeAxios = err as {
      response?: { status?: number }
      code?: string
      message?: string
    }
    const status = maybeAxios.response?.status
    if (typeof status === 'number') {
      return status === 429 || status >= 500 || status === 408
    }
    if (
      maybeAxios.code === 'ECONNABORTED' ||
      maybeAxios.code === 'ERR_NETWORK' ||
      maybeAxios.code === 'ETIMEDOUT'
    ) {
      return true
    }
    if (
      typeof maybeAxios.message === 'string' &&
      /network|timeout|failed to fetch|econnreset/i.test(maybeAxios.message)
    ) {
      return true
    }
  }

  return false
}

export function computeBackoffDelayMs(
  attemptIndex: number,
  retryAfterMs: number | null = null,
  baseMs = 1200,
  maxMs = 15_000
): number {
  const exp = Math.min(baseMs * 2 ** attemptIndex, maxMs)
  if (retryAfterMs !== null && retryAfterMs > 0) {
    return Math.min(Math.max(exp, retryAfterMs), 60_000)
  }
  return exp
}

export function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    function onAbort() {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export interface BoundedRetryOptions {
  maxRetries?: number
  baseDelayMs?: number
  signal?: AbortSignal
  sleepFn?: (ms: number, signal?: AbortSignal) => Promise<void>
}

/**
 * Execute an async fetch with bounded retries and exponential backoff.
 * Immediately exits on AbortError or non-transient errors (e.g. HTTP 400, malformed JSON).
 * On HTTP 429, pauses rather than hammering upstream APIs.
 */
export async function fetchWithBoundedRetry<T>(
  task: () => Promise<T>,
  options: BoundedRetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? MAX_TRANSIENT_RETRIES
  const baseDelayMs = options.baseDelayMs ?? 1200
  const sleep = options.sleepFn ?? sleepWithAbort

  let lastError: unknown
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    try {
      return await task()
    } catch (err) {
      lastError = err
      if (isAbortError(err)) throw err

      // On rate limit (429), do at most one short backoff if Retry-After <= 15s, otherwise surface immediately
      if (err instanceof WeatherHttpError && err.status === 429) {
        if (attempt === 0 && (err.retryAfterMs ?? 0) <= 15_000 && maxRetries > 0) {
          const waitMs = computeBackoffDelayMs(attempt, err.retryAfterMs, baseDelayMs)
          await sleep(waitMs, options.signal)
          continue
        }
        throw err
      }

      if (!isTransientWeatherError(err) || attempt >= maxRetries) {
        throw err
      }

      const retryAfter = err instanceof WeatherHttpError ? err.retryAfterMs : null
      const delayMs = computeBackoffDelayMs(attempt, retryAfter, baseDelayMs)
      await sleep(delayMs, options.signal)
    }
  }

  throw lastError
}

export function formatLocalClockTime(date: Date): string {
  const hour24 = date.getHours()
  const minute = date.getMinutes()
  const period = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`
}

export interface PollingSchedulerCallbacks {
  onPoll: () => Promise<void>
  isVisible: () => boolean
  isOnline: () => boolean
  now?: () => number
  intervalMs?: number
}

/**
 * Pure, deterministic polling coordinator enforcing:
 * - ~60s interval when visible and online
 * - pause when document is hidden
 * - refresh on return to visibility if interval elapsed
 * - zero overlapping in-flight polls
 * - automatic cooldown on consecutive errors / rate limits
 */
export class WeatherPollingController {
  private readonly callbacks: PollingSchedulerCallbacks
  private readonly baseIntervalMs: number
  private readonly now: () => number
  private timer: ReturnType<typeof setTimeout> | null = null
  private inFlight = false
  private disposed = false
  private lastCompletedAtMs = 0
  private consecutiveFailures = 0

  constructor(callbacks: PollingSchedulerCallbacks) {
    this.callbacks = callbacks
    this.baseIntervalMs = callbacks.intervalMs ?? WEATHER_POLL_INTERVAL_MS
    this.now = callbacks.now ?? (() => Date.now())
  }

  markSuccess(): void {
    this.lastCompletedAtMs = this.now()
    this.consecutiveFailures = 0
  }

  markFailure(cooldownMs?: number): void {
    this.consecutiveFailures = Math.min(this.consecutiveFailures + 1, 4)
    if (cooldownMs && cooldownMs > 0) {
      this.scheduleNext(cooldownMs)
    }
  }

  getNextDelayMs(): number {
    if (this.consecutiveFailures === 0) return this.baseIntervalMs
    return Math.min(
      this.baseIntervalMs * 2 ** (this.consecutiveFailures - 1),
      300_000
    )
  }

  isRunning(): boolean {
    return this.inFlight
  }

  start(): void {
    if (this.disposed) return
    this.scheduleNext()
  }

  scheduleNext(overrideDelayMs?: number): void {
    if (this.disposed) return
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    if (!this.callbacks.isVisible() || !this.callbacks.isOnline()) {
      return
    }
    const delay = overrideDelayMs ?? this.getNextDelayMs()
    this.timer = setTimeout(() => {
      this.timer = null
      void this.triggerPoll()
    }, delay)
  }

  async triggerPoll(): Promise<boolean> {
    if (this.disposed || this.inFlight) return false
    if (!this.callbacks.isVisible() || !this.callbacks.isOnline()) {
      return false
    }

    this.inFlight = true
    try {
      await this.callbacks.onPoll()
      return true
    } finally {
      this.inFlight = false
      if (!this.disposed) {
        this.scheduleNext()
      }
    }
  }

  handleVisibilityChange(): void {
    if (this.disposed) return
    if (!this.callbacks.isVisible()) {
      if (this.timer !== null) {
        clearTimeout(this.timer)
        this.timer = null
      }
      return
    }

    const elapsed = this.now() - this.lastCompletedAtMs
    if (this.lastCompletedAtMs === 0 || elapsed >= this.baseIntervalMs) {
      void this.triggerPoll()
    } else {
      this.scheduleNext(this.baseIntervalMs - elapsed)
    }
  }

  handleOnlineChange(): void {
    if (this.disposed) return
    if (!this.callbacks.isOnline()) {
      if (this.timer !== null) {
        clearTimeout(this.timer)
        this.timer = null
      }
      return
    }
    void this.triggerPoll()
  }

  dispose(): void {
    this.disposed = true
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
  }
}
