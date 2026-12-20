import { useEffect, useState } from 'react'
import { MapPinIcon } from './Icons'
import { LeafletMapPicker } from './LeafletMapPicker'
import { PRESET_LOCATIONS, searchLocations } from '../services/weatherService'
import type { Location } from '../types/weather'
import './LocationModal.css'

interface LocationModalProps {
  isOpen: boolean
  currentLocation: Location
  onClose: () => void
  onSelect: (location: Location) => void
  onUseCurrentLocation: () => Promise<void>
}

type ModalMode = 'search' | 'map'

/**
 * Stitch-styled location picker supporting city search (Open-Meteo Geocoding),
 * browser geolocation, and key-free manual coordinate selection via Leaflet + OpenStreetMap.
 */
export function LocationModal({
  isOpen,
  currentLocation,
  onClose,
  onSelect,
  onUseCurrentLocation,
}: LocationModalProps) {
  const [mode, setMode] = useState<ModalMode>('search')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Location[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [geoPending, setGeoPending] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setSearchError(null)
    setMode('search')

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen || mode !== 'search') return
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setIsSearching(false)
      setSearchError(null)
      return
    }

    const controller = new AbortController()
    setIsSearching(true)
    setSearchError(null)

    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchLocations(trimmed, controller.signal)
        if (!controller.signal.aborted) {
          setResults(matches)
        }
      } catch (err) {
        if (!controller.signal.aborted && !(err instanceof DOMException && err.name === 'AbortError')) {
          setSearchError('Could not search cities right now. Try a preset below.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false)
        }
      }
    }, 300)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [query, isOpen, mode])

  if (!isOpen) return null

  async function handleGeolocation() {
    setGeoPending(true)
    setSearchError(null)
    try {
      await onUseCurrentLocation()
      onClose()
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to access your location.'
      )
    } finally {
      setGeoPending(false)
    }
  }

  function handleChoose(loc: Location) {
    onSelect(loc)
    setQuery('')
    onClose()
  }

  const showingSearch = query.trim().length >= 2
  const displayList = showingSearch ? results : PRESET_LOCATIONS

  return (
    <div
      className="ww-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Choose location"
      onClick={onClose}
    >
      <div className="ww-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ww-modal-head">
          <h2 className="ww-modal-title">Choose location</h2>
          <button type="button" className="ww-modal-close" onClick={onClose}>
            Cancel
          </button>
        </div>

        <div className="ww-mode-tabs" role="tablist" aria-label="Location selection method">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'search'}
            className={`ww-mode-tab${mode === 'search' ? ' ww-mode-tab--active' : ''}`}
            onClick={() => setMode('search')}
          >
            Search city
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'map'}
            className={`ww-mode-tab${mode === 'map' ? ' ww-mode-tab--active' : ''}`}
            onClick={() => setMode('map')}
          >
            Pick on map
          </button>
        </div>

        {mode === 'map' ? (
          <LeafletMapPicker
            initialLocation={currentLocation}
            onConfirm={handleChoose}
            onCancel={() => setMode('search')}
          />
        ) : (
          <>
            <input
              type="search"
              className="ww-modal-input"
              placeholder="Search city (e.g. Minneapolis, Toronto, Oslo)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />

            <button
              type="button"
              className="ww-geo-btn"
              onClick={handleGeolocation}
              disabled={geoPending}
            >
              <MapPinIcon className="ww-geo-icon" />
              <span>{geoPending ? 'Detecting location...' : 'Use my current location'}</span>
            </button>

            {searchError && <p className="ww-modal-error">{searchError}</p>}

            <div className="ww-modal-list-label">
              {showingSearch
                ? isSearching
                  ? 'Searching Open-Meteo...'
                  : `${displayList.length} result${displayList.length === 1 ? '' : 's'}`
                : 'Winter cities'}
            </div>

            <div className="ww-modal-list">
              {displayList.length === 0 && showingSearch && !isSearching ? (
                <div className="ww-modal-empty">No matching cities found.</div>
              ) : (
                displayList.map((loc) => {
                  const isSelected =
                    loc.name === currentLocation.name &&
                    Math.abs(loc.latitude - currentLocation.latitude) < 0.05
                  const region = [loc.admin1, loc.country].filter(Boolean).join(', ')
                  return (
                    <button
                      key={`${loc.name}-${loc.latitude}-${loc.longitude}`}
                      type="button"
                      className={`ww-modal-item${isSelected ? ' ww-modal-item--active' : ''}`}
                      onClick={() => handleChoose(loc)}
                    >
                      <span className="ww-modal-item-name">{loc.name}</span>
                      {region && <span className="ww-modal-item-region">{region}</span>}
                    </button>
                  )
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
