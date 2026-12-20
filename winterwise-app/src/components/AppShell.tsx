import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
  ForecastChartIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SlidersIcon,
  SnowflakeIcon,
} from './Icons'
import { IcedMountainsBackdrop } from './IcedMountainsBackdrop'
import { SnowfallBackground } from './SnowfallBackground'
import './AppShell.css'

interface AppShellProps {
  locationName: string
  onLocationClick?: () => void
  children: ReactNode
}

const NAV_ITEMS = [
  { to: '/', label: 'Today', icon: SnowflakeIcon, end: true },
  { to: '/forecast', label: 'Forecast', icon: ForecastChartIcon, end: false },
  { to: '/prepare', label: 'Prepare', icon: ShieldCheckIcon, end: false },
  { to: '/personalisation', label: 'Personalisation', icon: SlidersIcon, end: false },
] as const

/**
 * Persistent mobile-first shell matching the exported Stitch design:
 * top WinterWise brand bar with location pill, scrollable content, and 4-tab bottom navigation.
 */
export function AppShell({ locationName, onLocationClick, children }: AppShellProps) {
  return (
    <div className="ww-viewport">
      <div className="ww-frame">
        <IcedMountainsBackdrop />
        <SnowfallBackground />
        <header className="ww-topbar">
          <div className="ww-brand">
            <SnowflakeIcon className="ww-brand-icon" />
            <span className="ww-brand-title">WinterWise</span>
          </div>

          <button
            type="button"
            className="ww-location-pill"
            onClick={onLocationClick}
            aria-label={`Selected location: ${locationName}`}
          >
            <MapPinIcon className="ww-location-icon" />
            <span>{locationName}</span>
          </button>
        </header>

        <main className="ww-content">{children}</main>

        <nav className="ww-bottom-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `ww-nav-item${isActive ? ' ww-nav-item--active' : ''}`
              }
            >
              <Icon className="ww-nav-icon" />
              <span className="ww-nav-label">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
