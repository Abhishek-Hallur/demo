import React, { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Clock,
  Gauge,
  History,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react'
import { createBusIcon, createStopIcon } from '../../utils/mapIcons'
import { useTheme } from '../../context/ThemeContext'
import {
  DEFAULT_CENTER,
  formatDateTime,
  formatTime,
  sortStops,
} from '../../utils/trackingHelpers'

const PLAYBACK_SPEEDS = [0.5, 1, 2, 4, 8]

function ReplayViewportController({ points, stops }) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 120)
    return () => clearTimeout(timer)
  }, [map])

  useEffect(() => {
    const coords = []
    points.forEach((p) => {
      if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
        coords.push([p.lat, p.lng])
      }
    })
    stops.forEach((s) => {
      if (Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
        coords.push([s.lat, s.lng])
      }
    })

    if (coords.length === 1) {
      map.setView(coords[0], 15)
    } else if (coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [32, 32], maxZoom: 15 })
    }
  }, [map, points, stops])

  return null
}

/**
 * Modal Leaflet route playback viewer for parents reviewing a completed trip.
 */
export default function ParentTripReplayModal({ tripId, onClose }) {
  const { currentPreset } = useTheme() || {}
  const replayAccentColor = currentPreset?.colorHex || '#3b82f6'
  const replayBorderAccent = currentPreset?.borderHex || '#93c5fd'

  const [trip, setTrip] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)

  useEffect(() => {
    if (!tripId) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [tripId, onClose])

  useEffect(() => {
    if (!tripId) return undefined
    let active = true

    const fetchTripDetails = async () => {
      setLoading(true)
      setError('')
      setIsPlaying(false)
      setCurrentIndex(0)
      try {
        const res = await axios.get(`/api/parent/trips/${tripId}`)
        if (!active) return
        setTrip(res.data?.trip || res.data?.data || res.data)
      } catch (err) {
        if (!active) return
        setError(err.response?.data?.message || 'Unable to load trip replay data')
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchTripDetails()
    return () => {
      active = false
    }
  }, [tripId])

  const points = useMemo(() => {
    const raw = Array.isArray(trip?.locationHistory) ? trip.locationHistory : []
    return raw.filter((pt) => Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng))
  }, [trip])

  const stops = useMemo(() => sortStops(trip?.routeId?.stops || []), [trip])

  useEffect(() => {
    if (!isPlaying || points.length <= 1) return undefined

    const stepMs = Math.max(60, Math.round(700 / playbackSpeed))
    const timer = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= points.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, stepMs)

    return () => clearInterval(timer)
  }, [isPlaying, points.length, playbackSpeed])

  if (!tripId) return null

  const activePoint = points[currentIndex] || null
  const playedTrail = points.slice(0, currentIndex + 1).map((p) => [p.lat, p.lng])
  const fullTrail = points.map((p) => [p.lat, p.lng])
  const stopCoords = stops
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
    .map((s) => [s.lat, s.lng])

  const canPlay = points.length > 1
  const busNumber = trip?.busId?.busNumber || 'Bus'

  const handleTogglePlay = () => {
    if (!canPlay) return
    if (currentIndex >= points.length - 1) {
      setCurrentIndex(0)
    }
    setIsPlaying((prev) => !prev)
  }

  const handleReset = () => {
    setIsPlaying(false)
    setCurrentIndex(0)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-gray-50 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-replay-title"
    >
      <div className="bg-white border border-gray-200 rounded-3xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-gray-200">
          <div className="min-w-0">
            <h3 className="text-gray-900 flex items-center gap-2 truncate">
              <History className="w-4 h-4 text-teal-400 shrink-0" strokeWidth={1.5} />
              <span className="truncate">
                Trip replay {trip?.routeId?.name ? `— ${trip.routeId.name}` : ''}
              </span>
            </h3>
            {trip && (
              <p className="text-xs text-gray-500 mt-0.5 truncate font-mono tabular-nums">
                Bus {busNumber} · Driver {trip.driverId?.name || 'Assigned driver'} ·{' '}
                {formatDateTime(trip.startTime)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-white/[0.08] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            aria-label="Close trip replay"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-500 font-medium">
              Loading recorded GPS route telemetry...
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-sm text-rose-300">
              {error}
            </div>
          ) : (
            <>
              <div
                className="relative w-full rounded-2xl overflow-hidden border border-gray-200"
                style={{ height: '340px' }}
              >
                <MapContainer
                  center={
                    activePoint
                      ? [activePoint.lat, activePoint.lng]
                      : stopCoords[0] || DEFAULT_CENTER
                  }
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                  scrollWheelZoom
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <ReplayViewportController points={points} stops={stops} />

                  {stopCoords.length > 1 && (
                    <Polyline
                      positions={stopCoords}
                      pathOptions={{ color: '#64748b', weight: 2.5, dashArray: '6 6', opacity: 0.65 }}
                    />
                  )}

                  {fullTrail.length > 1 && (
                    <Polyline
                      positions={fullTrail}
                      pathOptions={{ color: '#94a3b8', weight: 3, opacity: 0.35 }}
                    />
                  )}

                  {playedTrail.length > 1 && (
                    <Polyline
                      positions={playedTrail}
                      pathOptions={{ color: replayAccentColor, weight: 4.5, opacity: 0.95 }}
                    />
                  )}

                  {stops.map((stop, idx) => {
                    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return null
                    return (
                      <Marker
                        key={stop._id || `${stop.name}-${idx}`}
                        position={[stop.lat, stop.lng]}
                        icon={createStopIcon(stop.sequence ?? idx + 1, false, false, replayAccentColor)}
                      >
                        <Popup className="saferide-popup">
                          <div className="text-xs space-y-0.5">
                            <p className="font-semibold text-teal-300">
                              Stop {stop.sequence ?? idx + 1}: {stop.name}
                            </p>
                            {stop.estimatedArrivalTime && (
                              <p className="text-gray-600 font-mono tabular-nums">
                                ETA {stop.estimatedArrivalTime}
                              </p>
                            )}
                          </div>
                        </Popup>
                      </Marker>
                    )
                  })}

                  {activePoint && (
                    <Marker
                      position={[activePoint.lat, activePoint.lng]}
                      icon={createBusIcon(busNumber, 'on_trip', true, replayAccentColor, replayBorderAccent)}
                    >
                      <Popup className="saferide-popup">
                        <div className="text-xs space-y-0.5">
                          <p className="font-semibold font-mono text-teal-300">{busNumber}</p>
                          <p className="text-gray-900 font-mono tabular-nums">
                            {Math.round(activePoint.speed || 0)} km/h
                          </p>
                          <p className="text-gray-500 font-mono tabular-nums">
                            {formatTime(activePoint.timestamp)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                  )}
                </MapContainer>

                {points.length === 0 && (
                  <div className="absolute inset-0 z-[500] bg-gray-50 flex items-center justify-center p-4 text-center">
                    <p className="text-sm text-gray-600">
                      No GPS breadcrumbs recorded for this trip
                    </p>
                  </div>
                )}
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                    {activePoint ? formatDateTime(activePoint.timestamp) : 'No timestamp'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-white">
                    <Gauge className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                    {activePoint ? `${Math.round(activePoint.speed || 0)} km/h` : '0 km/h'}
                  </span>
                  <span className="text-gray-500">
                    Point {points.length > 0 ? currentIndex + 1 : 0} / {points.length}
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={Math.max(0, points.length - 1)}
                  value={Math.min(currentIndex, Math.max(0, points.length - 1))}
                  disabled={!canPlay}
                  onChange={(e) => {
                    setIsPlaying(false)
                    setCurrentIndex(Number(e.target.value))
                  }}
                  className="w-full accent-teal-400 cursor-pointer disabled:opacity-40"
                  aria-label="Trip timeline scrubber"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      disabled={!canPlay}
                      className="h-10 inline-flex items-center gap-2 px-5 rounded-xl bg-teal-500 text-navy-deep font-semibold text-xs hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-4 h-4" strokeWidth={1.5} /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" strokeWidth={1.5} /> Play
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={points.length === 0}
                      className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white border border-gray-200 text-gray-700 text-xs font-medium hover:bg-white/[0.06] disabled:opacity-40 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} /> Reset
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-500 mr-1.5 font-sans">Speed</span>
                    {PLAYBACK_SPEEDS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackSpeed(spd)}
                        className={`h-8 px-2.5 rounded-lg text-xs font-mono tabular-nums font-medium border transition-colors ${
                          playbackSpeed === spd
                            ? 'bg-teal-500 text-navy-deep border-teal-500 font-semibold'
                            : 'bg-white text-gray-600 border-gray-200 hover:text-gray-900'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
