import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTRIBUTION =
  'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

/**
 * Interactive live-location map on OpenStreetMap via Leaflet.
 *
 * - Creates the map once per zoom level; location changes are cheap marker moves.
 * - Adds a pulsing marker while `live` is true.
 * - Returns null when no coordinates are available.
 */
export default function LiveMap({
  latitude,
  longitude,
  live = false,
  zoom = 15,
  height = 'h-64',
  className = '',
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const markerRef = useRef(null)

  // Stable per-render reference — new array identity on every render would
  // re-run the marker effect on each update.
  const target = useMemo(
    () =>
      Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
        ? [Number(latitude), Number(longitude)]
        : null,
    [latitude, longitude],
  )
  // The creation effect depends on zoom only, so track the latest target/live.
  const targetRef = useRef(target)
  const liveRef = useRef(live)
  targetRef.current = target
  liveRef.current = live

  const syncLive = (marker, isLive) => {
    const iconEl = marker?._icon
    if (!iconEl) return
    if (isLive) L.DomUtil.addClass(iconEl, 'live-marker')
    else L.DomUtil.removeClass(iconEl, 'live-marker')
  }

  useEffect(() => {
    const t = targetRef.current
    if (!t) return () => {}
    const el = containerRef.current
    if (!el) return () => {}

    const map = L.map(el, { center: t, zoom, zoomControl: true })
    L.tileLayer(OSM_TILES, { attribution: OSM_ATTRIBUTION, maxZoom: 19 }).addTo(map)
    const marker = L.marker(t, { interactive: false }).addTo(map)

    mapRef.current = map
    markerRef.current = marker
    syncLive(marker, liveRef.current)

    return () => {
      if (mapRef.current === map) mapRef.current = null
      if (markerRef.current === marker) markerRef.current = null
      map.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  // Move the marker when the device moves (or when the map receives a location).
  useEffect(() => {
    const marker = markerRef.current
    if (!target || !mapRef.current || !marker) return
    mapRef.current.setView(target, zoom, { animate: false })
    marker.setLatLng(target)
    syncLive(marker, live)
  }, [target, live, zoom])

  if (!target) return null

  return (
    <div
      ref={containerRef}
      className={`live-map-root map-frame w-full ${height} ${className}`}
      aria-label="Live GPS location map"
      role="region"
    />
  )
}
