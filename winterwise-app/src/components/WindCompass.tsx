import './WindCompass.css'

interface WindCompassProps {
  directionDeg: number
  cardinal: string
}

const COMPASS_TICKS = Array.from({ length: 24 }, (_, idx) => idx * 15)

/**
 * Circular wind direction meter matching the Stitch Today hero card.
 * Points toward the incoming wind bearing (e.g. 315° = NW).
 */
export function WindCompass({ directionDeg, cardinal }: WindCompassProps) {
  return (
    <div
      className="ww-compass"
      role="img"
      aria-label={`Wind direction ${cardinal} (${directionDeg} degrees)`}
    >
      <svg viewBox="0 0 120 120" className="ww-compass-svg">
        <defs>
          <radialGradient id="wwCompassGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(142, 197, 255, 0.16)" />
            <stop offset="70%" stopColor="rgba(142, 197, 255, 0.04)" />
            <stop offset="100%" stopColor="rgba(142, 197, 255, 0)" />
          </radialGradient>
        </defs>

        {/* Soft center radial glow */}
        <circle cx="60" cy="60" r="52" fill="url(#wwCompassGlow)" />

        {/* Outer and inner rings */}
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth="1"
        />
        <circle
          cx="60"
          cy="60"
          r="35"
          fill="none"
          stroke="rgba(255, 255, 255, 0.07)"
          strokeWidth="1"
          strokeDasharray="2 3"
        />

        {/* Degree ticks */}
        {COMPASS_TICKS.map((deg) => {
          const isMajor = deg % 90 === 0
          return (
            <line
              key={deg}
              x1="60"
              y1={isMajor ? 10 : 12}
              x2="60"
              y2={isMajor ? 16 : 15}
              stroke={
                isMajor
                  ? 'rgba(255, 255, 255, 0.34)'
                  : 'rgba(255, 255, 255, 0.14)'
              }
              strokeWidth={isMajor ? 1.3 : 1}
              transform={`rotate(${deg} 60 60)`}
            />
          )
        })}

        {/* Directional pointer rotated to wind bearing */}
        <g transform={`rotate(${directionDeg} 60 60)`}>
          <polygon
            points="60,21 69,56 60,49 51,56"
            fill="#9FD0FF"
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="0.75"
          />
          <polygon
            points="60,49 65,69 60,64 55,69"
            fill="rgba(142, 197, 255, 0.25)"
          />
        </g>

        {/* Center hub */}
        <circle cx="60" cy="60" r="4" fill="#0B111A" stroke="#8EC5FF" strokeWidth="1.8" />
      </svg>
    </div>
  )
}
