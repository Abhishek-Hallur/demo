/**
 * Shared formatting, ID normalization, and route-interpolation helpers
 * for SafeRide Phase 2 live map & dashboards.
 */

// Default map center: Bengaluru, India
export const DEFAULT_CENTER = [12.9716, 77.5946]

// Fallback Bengaluru stops used by the local browser GPS simulator
// when a bus route has fewer than 2 stops configured.
export const DEMO_BENGALURU_WAYPOINTS = [
  { name: 'Koramangala 4th Block', lat: 12.9352, lng: 77.6245 },
  { name: 'Indiranagar 100ft Rd', lat: 12.9784, lng: 77.6408 },
  { name: 'MG Road Metro', lat: 12.9756, lng: 77.6066 },
  { name: 'Cubbon Park Gate', lat: 12.9763, lng: 77.5929 },
  { name: 'Vidhana Soudha School', lat: 12.9797, lng: 77.5912 },
]

/**
 * Safely extract a string MongoDB ID from either a populated object or raw ID string.
 */
export const normalizeId = (value) => {
  if (!value) return ''
  if (typeof value === 'string') return value
  return String(value._id || value.id || '')
}

/**
 * Escape HTML special characters before interpolating strings into Leaflet divIcon HTML.
 */
export const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Sort route stops by their numeric sequence number (ascending).
 */
export const sortStops = (stops = []) => {
  if (!Array.isArray(stops)) return []
  return [...stops]
    .filter((stop) => stop && typeof stop.lat === 'number' && typeof stop.lng === 'number')
    .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
}

/**
 * Build smooth intermediate GPS points between consecutive stops
 * for the browser-based Demo GPS Simulator.
 */
export const buildInterpolatedRoute = (stops = [], stepsPerSegment = 8) => {
  const validStops = sortStops(stops)
  const waypoints = validStops.length >= 2 ? validStops : DEMO_BENGALURU_WAYPOINTS

  const points = []
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const start = waypoints[i]
    const end = waypoints[i + 1]

    for (let step = 0; step < stepsPerSegment; step += 1) {
      const t = step / stepsPerSegment
      points.push({
        lat: Number((start.lat + (end.lat - start.lat) * t).toFixed(6)),
        lng: Number((start.lng + (end.lng - start.lng) * t).toFixed(6)),
        stopName: step === 0 ? start.name : `En route to ${end.name}`,
      })
    }
  }

  // Include final stop
  const last = waypoints[waypoints.length - 1]
  points.push({
    lat: Number(last.lat.toFixed(6)),
    lng: Number(last.lng.toFixed(6)),
    stopName: last.name,
  })

  return points
}

/**
 * Format a Date/ISO string as HH:MM:SS.
 */
export const formatTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

/**
 * Format a Date/ISO string as short date + time.
 */
export const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Format elapsed milliseconds as HH:MM:SS.
 */
export const formatElapsed = (ms) => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

/**
 * Format distance in meters as e.g. "450 m" or "2.4 km".
 */
export const formatDistance = (meters) => {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '—'
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

/**
 * Shared badge classes for alert severities across Admin and Parent UIs.
 */
export const ALERT_SEVERITY_STYLES = {
  critical: 'bg-status-err/15 text-status-err border-status-err/30',
  high: 'bg-status-err/15 text-status-err border-status-err/30',
  medium: 'bg-status-warn/15 text-status-warn border-status-warn/30',
  low: 'bg-ink-raised text-ink-secondary border-white/[0.08]',
}
