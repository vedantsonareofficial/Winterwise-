import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { searchLocations } from '../services/weatherService'
import type { Location } from '../types/weather'
import {
  buildManualMapLocation,
  formatCoordinatesLabel,
  validateCoordinates,
} from '../utils/locationValidation'
import './LeafletMapPicker.css'

interface LeafletMapPickerProps {
  initialLocation: Location
  onConfirm: (location: Location) => void
  onCancel: () => void
}

function createWinterPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'ww-leaflet-pin-wrap',
    html: `<span class="ww-leaflet-pin" aria-hidden="true"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

/**
 * Key-free interactive OpenStreetMap location picker powered by Leaflet.
 * Supports city jump search, map click-to-select, draggable pin,
 * coordinate validation, offline/tile-error notice, and Confirm / Cancel flow.
 */
export function LeafletMapPicker({
  initialLocation,
  onConfirm,
  onCancel,
}: LeafletMapPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markerInstanceRef = useRef<L.Marker | null>(null)

  const [draftLat, setDraftLat] = useState<number>(initialLocation.latitude)
  const [draftLon, setDraftLon] = useState<number>(initialLocation.longitude)
  const [draftLabel, setDraftLabel] = useState<string>(initialLocation.name)

  const [tileWarning, setTileWarning] = useState<string | null>(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false
      ? 'Offline mode: map tiles cannot load, but you can still inspect or cancel.'
      : null
  )
  const [jumpQuery, setJumpQuery] = useState('')
  const [jumpResults, setJumpResults] = useState<Location[]>([])
  const [jumpLoading, setJumpLoading] = useState(false)
  const [jumpError, setJumpError] = useState<string | null>(null)
  const [coordError, setCoordError] = useState<string | null>(null)

  useEffect(() => {
    setDraftLat(initialLocation.latitude)
    setDraftLon(initialLocation.longitude)
    setDraftLabel(initialLocation.name)
  }, [initialLocation])

  useEffect(() => {
    const container = mapContainerRef.current
    if (!container) return

    const map = L.map(container, {
      center: [initialLocation.latitude, initialLocation.longitude],
      zoom: 10,
      zoomControl: true,
    })

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    })

    tiles.on('tileerror', () => {
      setTileWarning(
        'Map tiles could not load right now. You can still click on the canvas or retry when online.'
      )
    })

    tiles.on('load', () => {
      setTileWarning(null)
    })

    tiles.addTo(map)

    const marker = L.marker(
      [initialLocation.latitude, initialLocation.longitude],
      {
        draggable: true,
        icon: createWinterPinIcon(),
      }
    ).addTo(map)

    function applyPoint(lat: number, lng: number) {
      const check = validateCoordinates(lat, lng)
      if (!check.valid) {
        setCoordError(check.error)
        return
      }
      setCoordError(null)
      marker.setLatLng([check.latitude, check.longitude])
      setDraftLat(check.latitude)
      setDraftLon(check.longitude)
      setDraftLabel('')
    }

    map.on('click', (event: L.LeafletMouseEvent) => {
      applyPoint(event.latlng.lat, event.latlng.lng)
    })

    marker.on('dragend', () => {
      const pos = marker.getLatLng()
      applyPoint(pos.lat, pos.lng)
    })

    mapInstanceRef.current = map
    markerInstanceRef.current = marker

    // Ensure Leaflet measures modal container dimensions accurately after mount
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize()
    }, 60)

    return () => {
      window.clearTimeout(resizeTimer)
      map.remove()
      mapInstanceRef.current = null
      markerInstanceRef.current = null
    }
  }, [initialLocation.latitude, initialLocation.longitude])

  // Open-Meteo city jump search (no API key required)
  useEffect(() => {
    const trimmed = jumpQuery.trim()
    if (trimmed.length < 2) {
      setJumpResults([])
      setJumpLoading(false)
      setJumpError(null)
      return
    }

    const controller = new AbortController()
    setJumpLoading(true)
    setJumpError(null)

    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchLocations(trimmed, controller.signal)
        if (!controller.signal.aborted) {
          setJumpResults(matches)
        }
      } catch (err) {
        if (
          !controller.signal.aborted &&
          !(err instanceof DOMException && err.name === 'AbortError')
        ) {
          setJumpError('City search unavailable. Click directly on the map instead.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setJumpLoading(false)
        }
      }
    }, 300)

    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [jumpQuery])

  function handleJumpToCity(loc: Location) {
    const check = validateCoordinates(loc.latitude, loc.longitude)
    if (!check.valid) {
      setCoordError(check.error)
      return
    }
    setCoordError(null)
    setDraftLat(check.latitude)
    setDraftLon(check.longitude)
    setDraftLabel(loc.name)
    setJumpQuery('')
    setJumpResults([])

    if (mapInstanceRef.current && markerInstanceRef.current) {
      mapInstanceRef.current.setView([check.latitude, check.longitude], 10)
      markerInstanceRef.current.setLatLng([check.latitude, check.longitude])
    }
  }

  function handleConfirm() {
    const check = validateCoordinates(draftLat, draftLon)
    if (!check.valid) {
      setCoordError(check.error)
      return
    }
    const nextLocation = buildManualMapLocation(
      check.latitude,
      check.longitude,
      draftLabel
    )
    onConfirm(nextLocation)
  }

  const coordCheck = validateCoordinates(draftLat, draftLon)

  return (
    <div className="ww-map-picker">
      <div className="ww-map-jump-wrap">
        <input
          type="search"
          className="ww-modal-input"
          placeholder="Jump map to city (Open-Meteo search)..."
          value={jumpQuery}
          onChange={(e) => setJumpQuery(e.target.value)}
        />
        {jumpLoading && (
          <div className="ww-map-jump-status">Searching cities...</div>
        )}
        {jumpError && <div className="ww-modal-error">{jumpError}</div>}
        {!jumpLoading && !jumpError && jumpQuery.trim().length >= 2 && (
          <div className="ww-map-jump-list">
            {jumpResults.length === 0 ? (
              <div className="ww-map-jump-empty">No matching cities found.</div>
            ) : (
              jumpResults.slice(0, 4).map((loc) => (
                <button
                  key={`${loc.name}-${loc.latitude}-${loc.longitude}`}
                  type="button"
                  className="ww-map-jump-item"
                  onClick={() => handleJumpToCity(loc)}
                >
                  <span>{loc.name}</span>
                  <span className="ww-map-jump-region">
                    {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="ww-map-stage">
        <div
          ref={mapContainerRef}
          className="ww-map-canvas ww-leaflet-map"
          aria-label="Interactive OpenStreetMap location picker"
        />
      </div>

      <div className="ww-map-hint">
        Tap anywhere on the map or drag the ice-blue pin to set coordinates.
      </div>

      {tileWarning && (
        <p className="ww-modal-error" role="status">
          {tileWarning}
        </p>
      )}

      <div className="ww-map-coords">
        <div className="ww-map-coords-label">Selected coordinates</div>
        <div className="ww-map-coords-val tabular-nums">
          {coordCheck.valid
            ? formatCoordinatesLabel(coordCheck.latitude, coordCheck.longitude)
            : 'Invalid coordinates'}
        </div>
        <input
          type="text"
          className="ww-map-label-input"
          placeholder="Optional label (e.g. Trailhead, Campus)"
          value={draftLabel}
          onChange={(e) => setDraftLabel(e.target.value)}
        />
      </div>

      {coordError && <p className="ww-modal-error">{coordError}</p>}

      <div className="ww-map-actions">
        <button
          type="button"
          className="ww-map-btn ww-map-btn--ghost"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="ww-map-btn ww-map-btn--primary"
          onClick={handleConfirm}
          disabled={!coordCheck.valid}
        >
          Confirm location
        </button>
      </div>
    </div>
  )
}
