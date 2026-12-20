import { memo, type CSSProperties } from 'react'
import './SnowfallBackground.css'

interface FlakeSpec {
  id: number
  leftPct: number
  sizePx: number
  durationSec: number
  delaySec: number
  driftPx: number
  opacity: number
  reducedTopPct: number
}

// Deterministic, lightweight flake distribution (no per-frame JS or render randomness)
const FLAKES: readonly FlakeSpec[] = Array.from({ length: 64 }, (_, i) => {
  const tier = i % 3
  return {
    id: i,
    leftPct: Number((((i * 19 + 7) % 98) + 1).toFixed(1)),
    sizePx: tier === 0 ? 2 : tier === 1 ? 3 : 4,
    durationSec: Number((7.5 + (i % 7) * 1.35).toFixed(2)),
    delaySec: Number((-((i * 1.15) % 16)).toFixed(2)),
    driftPx: ((i % 5) - 2) * 12,
    opacity: tier === 0 ? 0.34 : tier === 1 ? 0.48 : 0.62,
    reducedTopPct: (i * 23 + 5) % 94,
  }
})

/**
 * Ambient visual snowfall layer rendered inside the WinterWise app frame
 * behind interactive cards, text, and controls.
 * Pure CSS compositor animation (transform + opacity) with pointer-events disabled
 * and automatic static fallback under prefers-reduced-motion.
 */
export const SnowfallBackground = memo(function SnowfallBackground() {
  return (
    <div
      className="ww-snowfall"
      aria-hidden="true"
      data-testid="snowfall-background"
    >
      {FLAKES.map((flake) => {
        const style = {
          left: `${flake.leftPct}%`,
          width: `${flake.sizePx}px`,
          height: `${flake.sizePx}px`,
          '--flake-duration': `${flake.durationSec}s`,
          '--flake-delay': `${flake.delaySec}s`,
          '--flake-drift': `${flake.driftPx}px`,
          '--flake-opacity': flake.opacity,
          '--reduced-top': `${flake.reducedTopPct}%`,
        } as CSSProperties

        return <span key={flake.id} className="ww-snowflake" style={style} />
      })}
    </div>
  )
})
