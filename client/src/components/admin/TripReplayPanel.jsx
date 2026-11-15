import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { toast } from 'react-toastify'
import {
  AlertTriangle,
  Clock,
  Gauge,
  History,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react'
import { createAlertMarkerIcon, createBusIcon, createStopIcon } from '../../utils/mapIcons'
import { useTheme } from '../../context/ThemeContext'
import {
  ALERT_SEVERITY_STYLES,
  DEFAULT_CENTER,
  formatDateTime,
  formatTime,
  normalizeId,
  sortStops,
} from '../../utils/trackingHelpers'

const PLAYBACK_SPEEDS = [0.5, 1, 2, 4, 8]

const ReplayMapController = ({ tripId, points, stops }) => {
  const map = useMap()
  const fittedTripRef = useRef('')

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 100)
    return () => clearTimeout(timer)
  }, [map, tripId])

  useEffect(() => {
    if (!tripId || fittedTripRef.current === tripId) return
    const allCoords = [
      ...points.map((p) => [p.lat, p.lng]),
      ...stops.map((s) => [s.lat, s.lng]),
    ]
    if (allCoords.length === 1) {
      map.flyTo(allCoords[0], 14, { duration: 0.6 })
      fittedTripRef.current = tripId
    } else if (allCoords.length > 1) {
      map.fitBounds(L.latLngBounds(allCoords), { padding: [40, 40], maxZoom: 15 })
      fittedTripRef.current = tripId
    }
  }, [map, tripId, points, stops])

  return null
}

/**
 * TripReplayPanel — Historical GPS Trip Playback for Admin Dashboard.
 */
const TripReplayPanel = () => {
  const { currentPreset } = useTheme() || {}
  const replayAccentColor = currentPreset?.colorHex || '#3b82f6'
  const replayBorderAccent = currentPreset?.borderHex || '#93c5fd'

  const [trips, setTrips] = useState([])
  const [selectedTripId, setSelectedTripId] = useState('')
  const [tripDetail, setTripDetail] = useState(null)
  const [tripAlerts, setTripAlerts] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackSpeed, setPlaybackSpeed] = useState(1)

  const fetchTripsList = useCallback(async () => {
    try {
      setLoadingList(true)
      const res = await axios.get('/api/admin/trips')
      const list = res.data?.data ?? res.data?.trips ?? res.data ?? []
      const arr = Array.isArray(list) ? list : []
      setTrips(arr)

      if (arr.length > 0) {
        setSelectedTripId((prev) => {
          if (prev && arr.some((t) => normalizeId(t) === prev)) return prev
          const preferred = arr.find((t) => (t.pointCount || 0) > 0) || arr[0]
          return normalizeId(preferred)
        })
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load past trips')
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    fetchTripsList()
  }, [fetchTripsList])

  useEffect(() => {
    if (!selectedTripId) {
      setTripDetail(null)
      setTripAlerts([])
      return
    }

    let cancelled = false
    const loadDetail = async () => {
      try {
        setLoadingDetail(true)
        setIsPlaying(false)
        setCurrentIndex(0)

        const res = await axios.get(`/api/admin/trips/${selectedTripId}`)
        if (cancelled) return

        const tripObj = res.data?.trip ?? res.data?.data?.trip ?? res.data?.data ?? null
        const alertsList = res.data?.alerts ?? res.data?.data?.alerts ?? []

        setTripDetail(tripObj)
        setTripAlerts(Array.isArray(alertsList) ? alertsList : [])
      } catch (err) {
        if (!cancelled) {
          toast.error(err.response?.data?.message || 'Failed to load trip replay data')
        }
      } finally {
        if (!cancelled) setLoadingDetail(false)
      }
    }

    loadDetail()
    return () => {
      cancelled = true
    }
  }, [selectedTripId])

  const locationHistory = useMemo(() => {
    const raw = tripDetail?.locationHistory || []
    return raw.filter(
      (p) =>
        p &&
        typeof p.lat === 'number' &&
        typeof p.lng === 'number' &&
        !Number.isNaN(p.lat) &&
        !Number.isNaN(p.lng)
    )
  }, [tripDetail])

  const routeStops = useMemo(
    () => sortStops(tripDetail?.routeId?.stops || []),
    [tripDetail]
  )

  const routePolyline = useMemo(
    () => routeStops.map((s) => [s.lat, s.lng]),
    [routeStops]
  )

  const fullRecordedPath = useMemo(
    () => locationHistory.map((p) => [p.lat, p.lng]),
    [locationHistory]
  )

  const playedPath = useMemo(
    () => locationHistory.slice(0, currentIndex + 1).map((p) => [p.lat, p.lng]),
    [locationHistory, currentIndex]
  )

  const currentPoint = locationHistory[currentIndex] || null

  useEffect(() => {
    if (!isPlaying || locationHistory.length <= 1) return undefined

    const intervalMs = Math.max(60, Math.round(800 / playbackSpeed))
    const timer = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= locationHistory.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, intervalMs)

    return () => clearInterval(timer)
  }, [isPlaying, playbackSpeed, locationHistory.length])

  const handleJumpToAlert = (alert) => {
    if (locationHistory.length === 0 || !alert?.createdAt) return
    const targetMs = new Date(alert.createdAt).getTime()
    let bestIdx = 0
    let bestDiff = Infinity

    locationHistory.forEach((pt, idx) => {
      const ptMs = new Date(pt.timestamp).getTime()
      const diff = Math.abs(ptMs - targetMs)
      if (diff < bestDiff) {
        bestDiff = diff
        bestIdx = idx
      }
    })

    setIsPlaying(false)
    setCurrentIndex(bestIdx)
  }

  const handleTogglePlay = () => {
    if (locationHistory.length === 0) return
    if (currentIndex >= locationHistory.length - 1) {
      setCurrentIndex(0)
    }
    setIsPlaying((prev) => !prev)
  }

  const handleReset = () => {
    setIsPlaying(false)
    setCurrentIndex(0)
  }

  const formatTripDuration = (trip) => {
    if (!trip?.startTime || !trip?.endTime) return trip?.status === 'active' ? 'Active' : '—'
    const mins = Math.max(
      1,
      Math.round((new Date(trip.endTime).getTime() - new Date(trip.startTime).getTime()) / 60000)
    )
    return `${mins} min`
  }

  return (
    <div className="space-y-6">
      {/* ── Top Trip Selector Bar ────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
            <History className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-gray-900 ">Historical Trip Replay</h2>
            <p className="text-xs text-gray-500">
              Inspect recorded GPS telemetry breadcrumbs, speed variations, and safety events
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedTripId}
            onChange={(e) => setSelectedTripId(e.target.value)}
            disabled={loadingList || trips.length === 0}
            className="h-10 bg-gray-50 border border-gray-200 focus:border-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 rounded-xl px-3 text-xs text-gray-700 min-w-[280px]"
            aria-label="Select trip to replay"
          >
            {trips.length === 0 ? (
              <option value="">No trips recorded yet</option>
            ) : (
              trips.map((t) => {
                const id = normalizeId(t)
                const busNum = t.busId?.busNumber || 'Bus'
                const routeName = t.routeId?.name || 'Route'
                const pts = t.pointCount ?? t.locationHistory?.length ?? 0
                return (
                  <option key={id} value={id}>
                    {busNum} · {routeName} · {formatDateTime(t.startTime)} ({pts} pts)
                  </option>
                )
              })
            )}
          </select>

          <button
            type="button"
            onClick={fetchTripsList}
            className="h-10 flex items-center gap-2 px-4 rounded-xl bg-gray-50 border border-gray-200 hover:bg-white/[0.06] text-xs font-semibold text-gray-600 hover:text-gray-900 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gray-500" strokeWidth={1.5} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Empty / Loading States ───────────────────────────────────────── */}
      {loadingList || loadingDetail ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-sm text-gray-500 font-medium">
          Loading trip replay telemetry...
        </div>
      ) : trips.length === 0 || !tripDetail ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-gray-200 flex items-center justify-center text-gray-400 mx-auto">
            <History className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <h3 className="text-gray-900 ">No trips available for replay</h3>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Run a trip from the driver console or simulator to record GPS telemetry breadcrumbs
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* ── Replay Map + Scrubber Controls ───────────────────────────── */}
          <div className="xl:col-span-2 space-y-4">
            <div
              className="relative rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 shadow-sm"
              style={{ height: '460px' }}
            >
              <MapContainer
                center={
                  locationHistory[0]
                    ? [locationHistory[0].lat, locationHistory[0].lng]
                    : routePolyline[0] || DEFAULT_CENTER
                }
                zoom={13}
                style={{ height: '100%', width: '100%' }}
                scrollWheelZoom
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <ReplayMapController
                  tripId={normalizeId(tripDetail)}
                  points={locationHistory}
                  stops={routeStops}
                />

                {routePolyline.length >= 2 && (
                  <Polyline
                    positions={routePolyline}
                    pathOptions={{
                      color: '#64748b',
                      weight: 2.5,
                      opacity: 0.55,
                      dashArray: '6 6',
                    }}
                  />
                )}

                {fullRecordedPath.length >= 2 && (
                  <Polyline
                    positions={fullRecordedPath}
                    pathOptions={{ color: '#94a3b8', weight: 3, opacity: 0.3 }}
                  />
                )}

                {playedPath.length >= 2 && (
                  <Polyline
                    positions={playedPath}
                    pathOptions={{ color: replayAccentColor, weight: 4.5, opacity: 0.95 }}
                  />
                )}

                {routeStops.map((stop, idx) => (
                  <Marker
                    key={normalizeId(stop) || `rstop-${idx}`}
                    position={[stop.lat, stop.lng]}
                    icon={createStopIcon(stop.sequence ?? idx + 1, false, false, replayAccentColor)}
                  >
                    <Popup className="saferide-popup">
                      <div className="text-xs space-y-1">
                        <div className="font-semibold text-amber-300">
                          Stop #{stop.sequence ?? idx + 1}: {stop.name}
                        </div>
                        <div className="text-gray-600 font-mono tabular-nums">
                          Est {stop.estimatedArrivalTime || '—'}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                ))}

                {tripAlerts
                  .filter((a) => typeof a.lat === 'number' && typeof a.lng === 'number')
                  .map((alert) => (
                    <Marker
                      key={normalizeId(alert)}
                      position={[alert.lat, alert.lng]}
                      icon={createAlertMarkerIcon(alert.severity)}
                    >
                      <Popup className="saferide-popup">
                        <div className="text-xs space-y-1">
                          <div className="font-semibold capitalize text-red-400">
                            {String(alert.type || 'alert').replace('_', ' ')} ({alert.severity})
                          </div>
                          <div className="text-gray-900 font-medium">{alert.message}</div>
                          <div className="text-gray-500 font-mono tabular-nums">
                            {formatTime(alert.createdAt)}
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}

                {currentPoint && (
                  <Marker
                    position={[currentPoint.lat, currentPoint.lng]}
                    icon={createBusIcon(tripDetail.busId?.busNumber, 'on_trip', true, replayAccentColor, replayBorderAccent)}
                    zIndexOffset={1000}
                  >
                    <Popup className="saferide-popup">
                      <div className="text-xs space-y-1">
                        <div className="font-bold font-mono text-teal-300">
                          {tripDetail.busId?.busNumber || 'Bus'}
                        </div>
                        <div className="font-mono tabular-nums text-gray-900">
                          {Math.round(currentPoint.speed || 0)} km/h
                        </div>
                        <div className="text-gray-500 font-mono tabular-nums">
                          {formatTime(currentPoint.timestamp)}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )}
              </MapContainer>

              {locationHistory.length === 0 && (
                <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center bg-gray-50/75">
                  <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-xs text-gray-600">
                    This trip has 0 recorded GPS breadcrumbs
                  </div>
                </div>
              )}
            </div>

            {/* Playback Controls + Timeline Scrubber */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    disabled={locationHistory.length <= 1}
                    className="h-10 flex items-center gap-2 px-5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-navy-deep font-semibold text-xs transition-all shadow-sm"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4" strokeWidth={1.5} />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" strokeWidth={1.5} />
                        Play
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={locationHistory.length === 0}
                    className="h-10 flex items-center gap-1.5 px-3.5 rounded-xl bg-gray-50 hover:bg-white/[0.06] disabled:opacity-40 text-gray-700 text-xs font-medium border border-gray-200 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Reset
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
                          : 'bg-gray-50 text-gray-600 border-gray-200 hover:text-gray-900'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, locationHistory.length - 1)}
                  value={currentIndex}
                  disabled={locationHistory.length <= 1}
                  onChange={(e) => {
                    setIsPlaying(false)
                    setCurrentIndex(Number(e.target.value))
                  }}
                  className="w-full accent-teal-400 cursor-pointer"
                  aria-label="Trip timeline scrubber"
                />

                <div className="flex flex-wrap items-center justify-between text-xs text-gray-500 font-mono tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                    {currentPoint ? formatTime(currentPoint.timestamp) : '—'}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-gray-400" strokeWidth={1.5} />
                    <span className="text-gray-900 font-medium">
                      {Math.round(currentPoint?.speed || 0)} km/h
                    </span>
                  </span>
                  <span className="text-gray-500">
                    Point {locationHistory.length > 0 ? currentIndex + 1 : 0} /{' '}
                    {locationHistory.length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Right Column: Trip Summary + Clickable Alerts Timeline ─── */}
          <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3.5 shadow-sm">
              <h3 className="text-gray-900 ">Trip Summary</h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-gray-100">
                  <span className="text-gray-500">Bus</span>
                  <span className="font-mono font-bold text-teal-300">
                    {tripDetail.busId?.busNumber || '—'}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-gray-100">
                  <span className="text-gray-500">Route</span>
                  <span className="text-gray-900 font-medium">{tripDetail.routeId?.name || '—'}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-gray-100">
                  <span className="text-gray-500">Driver</span>
                  <span className="text-gray-900 font-medium">{tripDetail.driverId?.name || '—'}</span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-gray-100">
                  <span className="text-gray-500">Duration</span>
                  <span className="font-mono tabular-nums text-gray-900">
                    {formatTripDuration(tripDetail)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-gray-100">
                  <span className="text-gray-500">Students Boarded</span>
                  <span className="font-mono tabular-nums text-emerald-400 font-semibold flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {tripDetail.studentsBoarded?.length || 0}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-gray-500">Missed Children</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      (tripDetail.studentsNotDeboarded?.length || 0) > 0
                        ? 'text-rose-400'
                        : 'text-gray-500'
                    }`}
                  >
                    {tripDetail.studentsNotDeboarded?.length || 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-gray-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-gray-500" strokeWidth={1.5} />
                  Trip Alerts
                </h3>
                <span className="text-xs font-mono tabular-nums px-2 py-0.5 rounded-full bg-white/[0.06] text-gray-600">
                  {tripAlerts.length}
                </span>
              </div>

              {tripAlerts.length === 0 ? (
                <p className="text-xs text-gray-500 py-4 text-center">
                  No safety alerts recorded during this trip
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {tripAlerts.map((alert) => {
                    const sevStyle =
                      ALERT_SEVERITY_STYLES[alert.severity] || ALERT_SEVERITY_STYLES.medium
                    return (
                      <button
                        key={normalizeId(alert)}
                        type="button"
                        onClick={() => handleJumpToAlert(alert)}
                        className="w-full text-left bg-gray-50 hover:bg-white/[0.06] border border-gray-200 hover:border-teal-500/40 rounded-xl p-3 space-y-1 transition-all"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize border ${sevStyle}`}
                          >
                            {String(alert.type || 'alert').replace('_', ' ')}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-gray-500">
                            {formatTime(alert.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700">{alert.message}</p>
                        <span className="text-[11px] text-teal-400 font-medium">Jump to timestamp →</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TripReplayPanel
