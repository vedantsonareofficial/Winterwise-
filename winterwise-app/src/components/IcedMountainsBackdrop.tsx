import { memo } from 'react'
import './IcedMountainsBackdrop.css'

/**
 * Subtle, faded iced-mountain silhouette anchored solely to the bottom of the
 * app frame using white and ice-blue tones that blend into the Stitch canvas.
 */
export const IcedMountainsBackdrop = memo(function IcedMountainsBackdrop() {
  return (
    <div
      className="ww-mountains"
      aria-hidden="true"
      data-testid="iced-mountains-backdrop"
    >
      <svg
        viewBox="0 0 430 220"
        preserveAspectRatio="none"
        className="ww-mountains-svg"
      >
        <defs>
          {/* Far ridge: soft ice-blue mist fading downward into the UI */}
          <linearGradient id="wwIceRidgeFar" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8EC5FF" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#72B1F0" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#090D14" stopOpacity="0" />
          </linearGradient>

          {/* Mid ridge: frosty white-to-ice-blue gradient */}
          <linearGradient id="wwIceRidgeMid" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#EAF4FF" stopOpacity="0.24" />
            <stop offset="50%" stopColor="#8EC5FF" stopOpacity="0.13" />
            <stop offset="100%" stopColor="#090D14" stopOpacity="0.02" />
          </linearGradient>

          {/* Sunlit/moonlit crystalline facet highlights */}
          <linearGradient id="wwIceFacet" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.30" />
            <stop offset="65%" stopColor="#9ED0FF" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#8EC5FF" stopOpacity="0" />
          </linearGradient>

          {/* Near foreground ridge: soft frosted ice sheen */}
          <linearGradient id="wwIceRidgeNear" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F2F8FF" stopOpacity="0.20" />
            <stop offset="45%" stopColor="#7FB8F2" stopOpacity="0.11" />
            <stop offset="100%" stopColor="#141C29" stopOpacity="0.04" />
          </linearGradient>

          {/* Top-edge mist fade so the backdrop blends smoothly into the canvas */}
          <linearGradient id="wwMistMaskGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="78%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.7" />
          </linearGradient>

          <mask id="wwMountainsFade">
            <rect x="0" y="0" width="430" height="220" fill="url(#wwMistMaskGrad)" />
          </mask>
        </defs>

        <g mask="url(#wwMountainsFade)">
          {/* Far mountain range */}
          <path
            d="M0,220 L0,148 L52,102 L106,136 L168,78 L224,124 L292,70 L356,118 L402,92 L430,114 L430,220 Z"
            fill="url(#wwIceRidgeFar)"
          />

          {/* Mid frosted ice peaks */}
          <path
            d="M0,220 L0,168 L42,134 L88,158 L146,104 L204,152 L258,112 L322,154 L380,108 L430,142 L430,220 Z"
            fill="url(#wwIceRidgeMid)"
          />

          {/* Lit crystalline snow facets on left slopes */}
          <polygon
            points="146,104 146,170 204,152"
            fill="url(#wwIceFacet)"
          />
          <polygon
            points="258,112 252,175 322,154"
            fill="url(#wwIceFacet)"
          />
          <polygon
            points="380,108 374,178 430,142"
            fill="url(#wwIceFacet)"
          />

          {/* Near low ice ridge */}
          <path
            d="M0,220 L0,182 L64,152 L124,180 L190,144 L250,178 L314,148 L374,178 L430,156 L430,220 Z"
            fill="url(#wwIceRidgeNear)"
          />

          {/* Delicate frosted ridge rim lines */}
          <polyline
            points="0,168 42,134 88,158 146,104 204,152 258,112 322,154 380,108 430,142"
            fill="none"
            stroke="rgba(232, 245, 255, 0.24)"
            strokeWidth="1"
          />
          <polyline
            points="0,182 64,152 124,180 190,144 250,178 314,148 374,178 430,156"
            fill="none"
            stroke="rgba(142, 197, 255, 0.22)"
            strokeWidth="1"
          />
        </g>
      </svg>
    </div>
  )
})
