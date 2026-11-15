import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  AlertTriangle,
  Bus as BusIcon,
  CheckCircle2,
  Clock,
  Compass,
  Gauge,
  MapPin,
  Navigation,
  Play,
  QrCode,
  Radio,
  Route as RouteIcon,
  Shield,
  ShieldAlert,
  Square,
  Users,
  X,
  Phone,
  AlertCircle,
  HelpCircle,
  Check,
  Search,
} from 'lucide-react'
import NavigationLayout from '../../components/NavigationLayout'
import BusMap from '../../components/BusMap'
import RouteProgressStrip from '../../components/RouteProgressStrip'
import { useAuth } from '../../context/AuthContext'
import { useSocket, useSocketConnected } from '../../context/SocketContext'
import {
  buildInterpolatedRoute,
  formatDistance,
  formatElapsed,
  formatTime,
  normalizeId,
  sortStops,
} from '../../utils/trackingHelpers'

const QrScannerModal = lazy(() => import('../../components/driver/QrScannerModal'))

/**
 * Driver Dashboard — Simplified, touch-first mobile console designed for stationary use.
 */
const DriverDashboard = () => {
  const { user } = useAuth()
  const socket = useSocket()
  const isConnected = useSocketConnected()

  const [activeTab, setActiveTab] = useState('console')
  const [bus, setBus] = useState(null)
  const [activeTrip, setActiveTrip] = useState(null)
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [showStartConfirm, setShowStartConfirm] = useState(false)
  const [showEndConfirm, setShowEndConfirm] = useState(false)
  const [busEmptyConfirmed, setBusEmptyConfirmed] = useState(false)
  const [missedStudentsAlert, setMissedStudentsAlert] = useState([])

  const [showQrModal, setShowQrModal] = useState(false)
  const [showSosModal, setShowSosModal] = useState(false)
  const [sosMessage, setSosMessage] = useState('')
  const [sendingSos, setSendingSos] = useState(false)

  const [followBus, setFollowBus] = useState(true)
  const [demoMode, setDemoMode] = useState(false)
  const [gpsStatus, setGpsStatus] = useState('Stationary')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [lastEmittedAt, setLastEmittedAt] = useState(null)
  const [overspeedLimit, setOverspeedLimit] = useState(40)
  const [stopEtas, setStopEtas] = useState([])
  const [manifestSearch, setManifestSearch] = useState('')
  const [manifestFilter, setManifestFilter] = useState('all') // 'all' | 'waiting' | 'boarded' | 'deboarded'

  const simIndexRef = useRef(0)
  const activeTripRef = useRef(null)
  const busRef = useRef(null)

  useEffect(() => {
    activeTripRef.current = activeTrip
  }, [activeTrip])

  useEffect(() => {
    busRef.current = bus
  }, [bus])

  const routeObj = useMemo(() => {
    if (bus?.routeId && typeof bus.routeId === 'object') return bus.routeId
    if (activeTrip?.routeId && typeof activeTrip.routeId === 'object') return activeTrip.routeId
    return null
  }, [bus, activeTrip])

  const stops = useMemo(() => sortStops(routeObj?.stops || []), [routeObj])
  const simWaypoints = useMemo(() => buildInterpolatedRoute(stops, 8), [stops])

  const fetchActiveTrip = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axios.get('/api/driver/trip/active')
      const payload = res.data?.data ?? res.data

      if (payload && ('trip' in payload || 'bus' in payload)) {
        const fetchedTrip = payload.trip || null
        const fetchedBus =
          payload.bus ||
          (fetchedTrip?.busId && typeof fetchedTrip.busId === 'object' ? fetchedTrip.busId : null)
        setActiveTrip(fetchedTrip)
        setBus(fetchedBus)
      } else if (payload && payload._id) {
        setActiveTrip(payload)
        if (payload.busId && typeof payload.busId === 'object') {
          setBus({
            ...payload.busId,
            routeId: payload.routeId || payload.busId.routeId,
            tripStatus: 'on_trip',
          })
        }
      } else {
        setActiveTrip(null)
        const busRes = await axios.get('/api/auth/me')
        const driverId = busRes.data?.user?.id
        if (driverId) {
          const directBusRes = await axios.get('/api/admin/buses').catch(() => ({ data: [] }))
          const allBuses = directBusRes.data?.data || directBusRes.data || []
          const myBus = allBuses.find((b) => normalizeId(b.driverId) === driverId)
          if (myBus) setBus(myBus)
        }
      }
    } catch {
      setActiveTrip(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchDriverStudents = useCallback(async () => {
    try {
      const res = await axios.get('/api/driver/students')
      const data = res.data?.data ?? res.data
      setStudents(Array.isArray(data) ? data : [])
    } catch {
      setStudents([])
    }
  }, [])

  useEffect(() => {
    fetchActiveTrip()
    fetchDriverStudents()
  }, [fetchActiveTrip, fetchDriverStudents])

  // GPS Broadcast Callback
  const emitLocation = useCallback(
    (lat, lng, speedKmh, sourceLabel) => {
      const currentTrip = activeTripRef.current
      const currentBus = busRef.current
      const busId = normalizeId(currentBus) || normalizeId(currentTrip?.busId)
      const tripId = normalizeId(currentTrip)

      if (!busId || !tripId) return

      const cleanSpeed = Math.max(0, Math.round(Number(speedKmh) || 0))
      const timestamp = new Date().toISOString()

      setBus((prev) =>
        prev
          ? {
              ...prev,
              currentLat: lat,
              currentLng: lng,
              currentSpeed: cleanSpeed,
              tripStatus: 'on_trip',
              lastUpdated: timestamp,
            }
          : prev
      )
      setLastEmittedAt(timestamp)
      setGpsStatus(sourceLabel)

      if (socket && socket.connected) {
        socket.emit('driver:location', {
          tripId,
          busId,
          lat,
          lng,
          speed: cleanSpeed,
          timestamp,
        })
      }
    },
    [socket]
  )

  // Track Trip Duration
  useEffect(() => {
    if (!activeTrip?.startTime) {
      setElapsedMs(0)
      return undefined
    }

    const updateElapsed = () => {
      setElapsedMs(Date.now() - new Date(activeTrip.startTime).getTime())
    }
    updateElapsed()
    const timer = setInterval(updateElapsed, 1000)
    return () => clearInterval(timer)
  }, [activeTrip])

  // Periodic GPS Broadcast while trip is active
  useEffect(() => {
    if (!activeTrip) {
      setGpsStatus('Trip inactive')
      return undefined
    }

    if (demoMode) {
      const stepSimulator = () => {
        if (simWaypoints.length === 0) return
        const idx = simIndexRef.current % simWaypoints.length
        const point = simWaypoints[idx]
        simIndexRef.current = (idx + 1) % simWaypoints.length

        const demoSpeed = 24 + Math.floor(Math.random() * 12)
        emitLocation(point.lat, point.lng, demoSpeed, `Simulator (${point.stopName})`)
      }

      stepSimulator()
      const intervalId = setInterval(stepSimulator, 3000)
      return () => clearInterval(intervalId)
    }

    if (!('geolocation' in navigator)) {
      setGpsStatus('Geolocation unavailable')
      return undefined
    }

    const pollRealGps = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, speed } = pos.coords
          const speedKmh = speed != null && speed >= 0 ? speed * 3.6 : 0
          emitLocation(
            Number(latitude.toFixed(6)),
            Number(longitude.toFixed(6)),
            speedKmh,
            'Device GPS'
          )
        },
        (geoErr) => {
          setGpsStatus(`GPS error: ${geoErr.message}`)
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 2000 }
      )
    }

    pollRealGps()
    const pollId = setInterval(pollRealGps, 3000)
    return () => clearInterval(pollId)
  }, [activeTrip, demoMode, simWaypoints, emitLocation])

  const handleStartTrip = async () => {
    if (actionLoading) return
    try {
      setActionLoading(true)
      const res = await axios.post('/api/driver/trip/start')
      const newTrip = res.data?.data ?? res.data
      setActiveTrip(newTrip)
      setShowStartConfirm(false)

      setBus((prev) => ({
        ...(prev || {}),
        tripStatus: 'on_trip',
        currentSpeed: 0,
        lastUpdated: new Date().toISOString(),
      }))

      setStudents((prev) =>
        prev.map((s) => ({
          ...s,
          boardingStatus: 'waiting',
          boardedAt: null,
          deboaredAt: null,
        }))
      )

      await Promise.all([fetchActiveTrip(), fetchDriverStudents()])
      toast.success('Trip started. GPS broadcasting is now active.')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start trip')
    } finally {
      setActionLoading(false)
    }
  }

  const handleEndTrip = async () => {
    if (actionLoading || !busEmptyConfirmed) return
    try {
      setActionLoading(true)
      const res = await axios.post('/api/driver/trip/end', {
        busEmptyConfirmed: true,
      })
      const payload = res.data?.data ?? res.data
      const endedTrip = res.data?.trip || payload?.trip || payload
      const missedList =
        res.data?.missedStudents ?? endedTrip?.studentsNotDeboarded ?? []

      setDemoMode(false)
      setActiveTrip(null)
      setStopEtas([])
      setShowEndConfirm(false)
      setBusEmptyConfirmed(false)
      setBus((prev) =>
        prev
          ? {
              ...prev,
              tripStatus: 'idle',
              currentSpeed: 0,
            }
          : prev
      )

      if (Array.isArray(missedList) && missedList.length > 0) {
        setMissedStudentsAlert(missedList)
        toast.error(
          `CRITICAL: Missed child alert! ${missedList.length} student(s) not marked deboarded.`,
          { autoClose: false }
        )
      } else {
        setMissedStudentsAlert([])
        toast.success('Trip completed safely. Bus marked idle.')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to end trip')
    } finally {
      setActionLoading(false)
    }
  }

  const handleToggleBoarding = async (student, action) => {
    try {
      const res = await axios.post('/api/driver/boarding', {
        studentId: student._id,
        action,
        lat: typeof bus?.currentLat === 'number' ? bus.currentLat : undefined,
        lng: typeof bus?.currentLng === 'number' ? bus.currentLng : undefined,
      })
      const updated = res.data?.student || res.data?.data?.student
      if (updated) {
        setStudents((prev) =>
          prev.map((s) => (s._id === updated._id ? { ...s, ...updated } : s))
        )
        const verb = action === 'board' ? 'marked boarded' : 'marked deboarded'
        toast.success(`${student.name} ${verb}`)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update boarding status')
    }
  }

  const handleSendSos = async (e) => {
    e.preventDefault()
    if (sendingSos) return
    try {
      setSendingSos(true)
      await axios.post('/api/driver/sos', {
        lat: typeof bus?.currentLat === 'number' ? bus.currentLat : undefined,
        lng: typeof bus?.currentLng === 'number' ? bus.currentLng : undefined,
        message: sosMessage.trim() || 'Driver SOS Emergency Alert',
      })
      setShowSosModal(false)
      setSosMessage('')
      toast.error('Emergency SOS dispatched to Administration and Parents', {
        autoClose: 8000,
      })
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send SOS')
    } finally {
      setSendingSos(false)
    }
  }

  const handleBoardingSuccess = useCallback((updatedStudent) => {
    const targetId = normalizeId(updatedStudent)
    if (!targetId) return
    setStudents((prev) =>
      prev.map((st) => (normalizeId(st) === targetId ? { ...st, ...updatedStudent } : st))
    )
  }, [])

  const boardedCount = useMemo(
    () => students.filter((s) => s.boardingStatus === 'boarded').length,
    [students]
  )
  const waitingCount = useMemo(
    () => students.filter((s) => s.boardingStatus === 'waiting' || !s.boardingStatus).length,
    [students]
  )
  const deboardedCount = useMemo(
    () => students.filter((s) => s.boardingStatus === 'deboarded').length,
    [students]
  )

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const status = s.boardingStatus || 'waiting'
      if (manifestFilter !== 'all' && status !== manifestFilter) return false
      const q = manifestSearch.toLowerCase().trim()
      if (!q) return true
      return (
        s.name?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q) ||
        s.stopId?.name?.toLowerCase().includes(q)
      )
    })
  }, [students, manifestSearch, manifestFilter])

  const sidebarTabs = [
    { id: 'console', label: 'Trip Console', icon: Navigation },
    { id: 'manifest', label: 'Student Boarding', icon: Users, badge: waitingCount, badgeColor: 'amber' },
    { id: 'route', label: 'Route & Stops', icon: RouteIcon },
    { id: 'sos', label: 'Report Emergency / SOS', icon: AlertTriangle },
  ]

  return (
    <NavigationLayout
      role="driver"
      title="Driver Console"
      subtitle={`Welcome, ${user?.name || 'Driver'}. School Bus ${bus?.busNumber || 'BUS-101'}`}
      breadcrumbs={['SafeRide', 'Driver Console', sidebarTabs.find((t) => t.id === activeTab)?.label || 'Console']}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      tabs={sidebarTabs}
    >
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* ── SAFETY FIRST MANDATE BANNER ─────────────────────────────────── */}
        <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-amber-50 border border-teal-500/20 text-gray-900 text-xs sm:text-sm font-medium shadow-sm">
          <Shield className="w-5 h-5 shrink-0 text-amber-600" />
          <span>
            <strong>Safety Mandate:</strong> Only operate this console while your school bus is stationary and parked. Never interact with the screen while operating the vehicle.
          </span>
        </div>

        {/* ── MISSED CHILD CRITICAL ALERT BANNER ───────────────────────────── */}
        {missedStudentsAlert.length > 0 && (
          <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-6 text-red-900 space-y-3 shadow-md animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5 font-bold text-sm uppercase text-red-600">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              <span>Critical Notice: Unchecked Students Detected</span>
            </div>
            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
              The following student(s) were boarded but not marked deboarded when the trip ended. Please perform a physical inspection of all bus seats immediately:
            </p>
            <ul className="list-disc list-inside text-xs sm:text-sm font-bold text-amber-600 space-y-1">
              {missedStudentsAlert.map((st) => (
                <li key={st._id || st.name}>
                  {st.name} ({st.rollNumber || 'Student'})
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ── HERO TRIP CONTROLLER ────────────────────────────────────────── */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-7 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Transit Vehicle Status
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`w-3 h-3 rounded-full ${
                    activeTrip ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                  {activeTrip ? 'Active Trip in Progress' : 'Bus Stationary (Depot)'}
                </h2>
                <span className="text-xs font-mono font-bold text-gray-900 px-3 py-1 rounded-lg bg-gray-100 border border-gray-200">
                  {bus?.busNumber || 'BUS-101'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-500">
                Route: <strong className="text-gray-900">{routeObj?.name || 'South-Central Loop'}</strong> · {stops.length} designated stops
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {activeTrip && (
                <div className="text-right pr-3 border-r border-gray-200">
                  <div className="text-xs text-gray-500 uppercase tracking-wider">Trip Elapsed</div>
                  <div className="text-lg sm:text-xl font-bold font-mono text-gray-900 tabular-nums">
                    {formatElapsed(elapsedMs)}
                  </div>
                </div>
              )}

              {!activeTrip ? (
                <button
                  type="button"
                  onClick={() => setShowStartConfirm(true)}
                  disabled={actionLoading}
                  className="px-6 sm:px-8 py-3.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-sm sm:text-base shadow-sm hover:shadow-sm transition-all flex items-center gap-2.5 min-h-[52px] active:scale-[0.99]"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Morning Route</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowEndConfirm(true)}
                  disabled={actionLoading}
                  className="px-6 sm:px-8 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm sm:text-base shadow-sm hover:shadow-sm transition-all flex items-center gap-2.5 min-h-[52px] active:scale-[0.99]"
                >
                  <Square className="w-5 h-5 fill-current" />
                  <span>End Completed Trip</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── TAB 1: Main Trip Console ────────────────────────────────────── */}
        {activeTab === 'console' && (
          <div className="space-y-6">
            {/* Passenger Boarding Summary Deck */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block">Assigned</span>
                <span className="text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight">{students.length}</span>
                <span className="text-xs text-gray-500 block">Total students</span>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block">Waiting</span>
                <span className="text-3xl font-bold font-mono text-amber-400 tabular-nums tracking-tight">{waitingCount}</span>
                <span className="text-xs text-gray-500 block">At stops</span>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block">On Bus</span>
                <span className="text-3xl font-bold font-mono text-amber-600 tabular-nums tracking-tight">{boardedCount}</span>
                <span className="text-xs text-gray-500 block">In transit</span>
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider block">Deboarded</span>
                <span className="text-3xl font-bold font-mono text-emerald-400 tabular-nums tracking-tight">{deboardedCount}</span>
                <span className="text-xs text-gray-500 block">Safely arrived</span>
              </div>
            </div>

            {/* Ergonomic Quick Actions (Large Touch Buttons - Fitts's Law) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                disabled={!activeTrip}
                className="p-6 rounded-2xl bg-white hover:bg-gray-100 border border-gray-200 hover:border-gray-300 text-left transition-all flex items-center gap-4 disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm min-h-[76px] active:scale-[0.99]"
              >
                <div className="w-12 h-12 rounded-2xl bg-gray-100 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <QrCode className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-bold text-gray-900 tracking-tight">Scan Student QR Code</div>
                  <div className="text-xs text-gray-500 mt-1">Camera scanner or manual check</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('manifest')}
                className="p-6 rounded-2xl bg-white hover:bg-gray-100 border border-gray-200 hover:border-gray-300 text-left transition-all flex items-center gap-4 group shadow-sm min-h-[76px] active:scale-[0.99]"
              >
                <div className="w-12 h-12 rounded-2xl bg-gray-50 text-gray-600 flex items-center justify-center shrink-0 border border-gray-200 group-hover:scale-105 transition-transform">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-bold text-gray-900 tracking-tight">Passenger Manifest</div>
                  <div className="text-xs text-gray-500 mt-1">One-tap boarding controls</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShowSosModal(true)}
                className="p-6 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 text-left transition-all flex items-center gap-4 group shadow-sm min-h-[76px] active:scale-[0.99]"
              >
                <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-bold text-red-700 tracking-tight">Emergency SOS Dispatch</div>
                  <div className="text-xs text-red-600 mt-1">Immediate breakdown or medical alert</div>
                </div>
              </button>
            </div>

            {/* GPS Telemetry Bar & Simulator Toggle */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs shadow-sm">
              <div className="flex items-center gap-3">
                <span className="text-gray-500 uppercase tracking-wider font-semibold">GPS Telemetry:</span>
                <span className="font-bold text-gray-900 font-mono">{gpsStatus}</span>
                {activeTrip && (
                  <span className="text-gray-500">· Speed: <strong className="text-gray-900 font-mono text-sm">{Math.round(bus?.currentSpeed || 0)} km/h</strong></span>
                )}
              </div>

              {activeTrip && (
                <div className="flex items-center gap-2">
                  <label htmlFor="sim-toggle" className="text-gray-500 cursor-pointer text-xs">
                    Simulate Route GPS Coordinates:
                  </label>
                  <input
                    id="sim-toggle"
                    type="checkbox"
                    checked={demoMode}
                    onChange={(e) => setDemoMode(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-200 bg-gray-50 text-teal-600 focus:ring-teal-500"
                  />
                </div>
              )}
            </div>

            {/* Today's Trip Assignment Card */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-200 pb-4">
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-gray-900 tracking-tight">Today's Duty Itinerary</h3>
                </div>
                <span className="text-xs font-mono font-semibold px-3 py-1 rounded-lg bg-amber-50 border border-gray-200 text-gray-900">
                  Morning Shift
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs">
                <div className="space-y-1">
                  <span className="text-gray-500 font-semibold uppercase tracking-wider block">Timetable</span>
                  <div className="font-semibold text-gray-900 text-sm">
                    {stops[0]?.estimatedArrivalTime || '07:30'} — {stops[stops.length - 1]?.estimatedArrivalTime || '08:10'}
                  </div>
                  <div className="text-gray-500 font-mono">
                    {stops.length} stops · {routeObj?.totalDistanceKm || 12.5} km · ~{routeObj?.estimatedDurationMin || 35} min
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-gray-500 font-semibold uppercase tracking-wider block">Fleet Vehicle</span>
                  <div className="font-semibold text-gray-900 font-mono text-sm">
                    {bus?.busNumber || 'BUS-101'} <span className="text-gray-500 font-normal">({bus?.plateNumber || 'KA-01-SR-101'})</span>
                  </div>
                  <div className="text-gray-500">
                    Capacity: <strong>{bus?.capacity || 35}</strong> seats · Status: <span className="capitalize">{bus?.tripStatus === 'on_trip' ? 'En route' : 'Depot'}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-gray-500 font-semibold uppercase tracking-wider block">Driver Profile</span>
                  <div className="font-semibold text-gray-900 text-sm">
                    {user?.name || 'Ramesh Kumar'}
                  </div>
                  <div className="text-gray-500">
                    Phone: <span className="font-mono text-gray-700">{user?.phone || '+91 98450 11101'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Map Preview */}
            <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
              <BusMap
                buses={bus ? [bus] : []}
                stops={stops}
                height="420px"
                followBus={followBus}
                selectedBusId={normalizeId(bus)}
              />
            </div>
          </div>
        )}

        {/* ── TAB 2: Student Boarding Manifest ────────────────────────────── */}
        {activeTab === 'manifest' && (
          <div className="space-y-5">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">Student Boarding Manifest</h3>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Tap to record student boarding and deboarding checkpoints during the transit trip
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                disabled={!activeTrip}
                className="h-11 px-5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-semibold transition-all shadow-sm hover:shadow-sm disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                <QrCode className="w-4 h-4" />
                <span>Launch Camera Scanner</span>
              </button>
            </div>

            {/* Quick Search & Status Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
                <input
                  type="text"
                  value={manifestSearch}
                  onChange={(e) => setManifestSearch(e.target.value)}
                  placeholder="Search student by name, roll, or stop..."
                  className="w-full h-11 pl-10 pr-3.5 bg-gray-50 border border-gray-200 focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 placeholder-gray-400 font-medium transition-all"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-gray-50 p-1.5 rounded-xl border border-gray-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setManifestFilter('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    manifestFilter === 'all'
                      ? 'bg-gray-900 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  All ({students.length})
                </button>
                <button
                  type="button"
                  onClick={() => setManifestFilter('waiting')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    manifestFilter === 'waiting'
                      ? 'bg-amber-500 text-white font-bold shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Waiting ({waitingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManifestFilter('boarded')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    manifestFilter === 'boarded'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Boarded ({boardedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManifestFilter('deboarded')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    manifestFilter === 'deboarded'
                      ? 'bg-slate-700 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  Deboarded ({deboardedCount})
                </button>
              </div>
            </div>

            {students.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-gray-500 text-xs sm:text-sm shadow-sm">
                No students currently assigned to Bus {bus?.busNumber || 'BUS-101'}.
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-gray-500 text-xs sm:text-sm shadow-sm">
                No students match your search or filter criteria.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredStudents.map((student) => {
                  const status = student.boardingStatus || 'waiting'
                  const isBoarded = status === 'boarded'
                  const isDeboarded = status === 'deboarded'

                  return (
                    <div
                      key={student._id}
                      className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 shadow-sm ${
                        isBoarded
                          ? 'bg-green-50 border-green-200'
                          : isDeboarded
                          ? 'bg-white border-gray-100 opacity-80'
                          : 'bg-white border-gray-200 hover:border-gray-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-base font-bold text-gray-900 tracking-tight">{student.name}</div>
                          <div className="text-xs text-gray-600 font-mono mt-0.5">
                            Roll: {student.rollNumber} · Grade: {student.grade || '—'}
                          </div>
                          <div className="text-xs text-amber-600 flex items-center gap-1.5 mt-2 font-medium">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>Stop: {student.stopId?.name || 'Assigned Stop'}</span>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                            isBoarded
                              ? 'bg-emerald-500/20 text-emerald-300 border-green-200'
                              : isDeboarded
                              ? 'bg-gray-100 text-gray-900 border-gray-200'
                              : 'bg-amber-500/20 text-amber-600 border-amber-500/30'
                          }`}
                        >
                          {isBoarded ? 'Boarded' : isDeboarded ? 'Deboarded' : 'Waiting'}
                        </span>
                      </div>

                      {/* Large One-Tap Boarding Action Buttons (Driver Ergonomics) */}
                      <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-gray-100">
                        <button
                          type="button"
                          disabled={!activeTrip || isBoarded}
                          onClick={() => handleToggleBoarding(student, 'board')}
                          className="h-11 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-gray-900 hover:bg-gray-800 text-white transition-all disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm active:scale-[0.99]"
                        >
                          <Check className="w-4 h-4" />
                          <span>Mark Boarded</span>
                        </button>

                        <button
                          type="button"
                          disabled={!activeTrip || !isBoarded}
                          onClick={() => handleToggleBoarding(student, 'deboard')}
                          className="h-11 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-slate-700 hover:bg-slate-600 text-white transition-all disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-[0.99]"
                        >
                          <span>Mark Deboarded</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: Route & Stops Guide ─────────────────────────────────── */}
        {activeTab === 'route' && (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-6 border-b border-gray-100 bg-gray-50">
              <h3 className="text-base font-bold text-gray-900 tracking-tight flex items-center gap-2.5">
                <RouteIcon className="w-5 h-5 text-amber-600" />
                <span>{routeObj?.name || 'Route'} Scheduled Itinerary</span>
              </h3>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                {stops.length} designated stops in transit sequence
              </p>
            </div>
            <div className="divide-y divide-gray-100">
              {stops.map((stop, idx) => (
                <div key={stop._id || idx} className="p-5 flex items-center justify-between gap-4 hover:bg-gray-50/80 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center font-mono text-xs font-bold text-amber-600 shrink-0 shadow-sm">
                      {stop.sequence ?? idx + 1}
                    </div>
                    <div>
                      <div className="text-sm sm:text-base font-bold text-gray-900">{stop.name}</div>
                      <div className="text-xs text-gray-500 font-mono mt-0.5">
                        {stop.lat?.toFixed(4)}, {stop.lng?.toFixed(4)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-mono font-bold text-gray-900">{stop.estimatedArrivalTime || '—'}</div>
                    <div className="text-[11px] text-gray-500">Scheduled Time</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 4: SOS Emergency Reporting ──────────────────────────────── */}
        {activeTab === 'sos' && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
            <div className="flex items-center gap-3.5 text-red-600 border-b border-gray-100 pb-4">
              <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">Emergency Assistance Dispatch</h3>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  Instantly notify school administration and parents of urgent issues with live GPS coordinates
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSosMessage('Vehicle Breakdown / Mechanical Failure')
                  setShowSosModal(true)
                }}
                className="p-5 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 text-left transition-all group shadow-sm active:scale-[0.99]"
              >
                <div className="text-base font-bold text-red-700 tracking-tight">Mechanical Breakdown</div>
                <div className="text-xs text-red-600 mt-1.5 leading-relaxed font-medium">
                  Bus immobilized, engine stall, flat tire, or mechanical trouble
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSosMessage('Traffic Delay / Road Congestion (>15 mins)')
                  setShowSosModal(true)
                }}
                className="p-5 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-left transition-all group shadow-sm active:scale-[0.99]"
              >
                <div className="text-base font-bold text-amber-800 tracking-tight">Heavy Traffic Delay</div>
                <div className="text-xs text-amber-600 mt-1.5 leading-relaxed font-medium">
                  Route blockage, detour, or severe traffic delay (&gt;15 minutes)
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── START TRIP CONFIRMATION MODAL ─────────────────────────────────── */}
      {showStartConfirm && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-7 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">Start School Bus Journey?</h3>
                <p className="text-xs text-gray-500">Bus {bus?.busNumber || 'BUS-101'} · {routeObj?.name || 'Route'}</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              This will activate live telemetry broadcasting and notify all guardians that Bus <strong className="text-gray-900 font-semibold">{bus?.busNumber}</strong> has departed on its morning schedule.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowStartConfirm(false)}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartTrip}
                disabled={actionLoading}
                className="h-11 px-5 text-xs sm:text-sm font-bold rounded-xl bg-gray-900 hover:bg-gray-800 text-white transition-all shadow-sm active:scale-[0.99]"
              >
                Confirm & Start Trip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── END TRIP CONFIRMATION MODAL (WITH MANDATORY CHILD CHECK) ─────────── */}
      {showEndConfirm && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-7 space-y-5 shadow-2xl">
            <div>
              <h3 className="text-base font-bold text-gray-900 tracking-tight">End Trip & Verify Vehicle Empty</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                To prevent leaving any child unattended, you must walk the entire length of the bus and confirm no students remain seated or sleeping.
              </p>
            </div>

            {/* Passenger Manifest Reconciliation */}
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 text-xs space-y-2">
              <div className="font-semibold text-gray-500 uppercase text-[10px] tracking-wider">
                Passenger Reconciliation
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div>Total Enrolled: <strong className="text-gray-900">{students.length}</strong></div>
                <div>Deboarded Safely: <strong className="text-emerald-600 font-bold">{deboardedCount}</strong></div>
                <div>Still Onboard: <strong className={boardedCount > 0 ? "text-red-600 font-bold" : "text-gray-900"}>{boardedCount}</strong></div>
                <div>Never Boarded: <strong className="text-amber-600 font-bold">{waitingCount}</strong></div>
              </div>
              {boardedCount > 0 && (
                <div className="mt-2 p-3 rounded-xl bg-red-100 border border-red-200 text-red-700 text-xs font-semibold leading-relaxed">
                  ⚠️ WARNING: {boardedCount} student(s) remain recorded as BOARDED on this vehicle: (
                  {students.filter((s) => s.boardingStatus === 'boarded').map((s) => s.name).join(', ')}
                  ). Please verify before ending trip.
                </div>
              )}
              {boardedCount === 0 && (
                <div className="text-[11px] text-gray-900 font-medium">
                  ✓ Manifest clear: No students currently marked boarded ({deboardedCount > 0 ? 'all deboarded' : 'empty run'}).
                </div>
              )}
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer hover:border-gray-300 transition-colors">
              <input
                type="checkbox"
                checked={busEmptyConfirmed}
                onChange={(e) => setBusEmptyConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 bg-white text-gray-900 focus:ring-gray-900"
              />
              <span className="text-xs font-semibold text-gray-900 leading-snug">
                I confirm I have physically checked every seat on this bus and verify that all children have safely deboarded.
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowEndConfirm(false)}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!busEmptyConfirmed || actionLoading}
                onClick={handleEndTrip}
                className="h-11 px-5 text-xs sm:text-sm font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
              >
                Confirm & End Trip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SOS EMERGENCY MODAL ───────────────────────────────────────────── */}
      {showSosModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white border border-red-200 rounded-3xl p-7 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-xl bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 tracking-tight">Dispatch SOS Emergency Alert</h3>
                <p className="text-xs text-gray-500">Live GPS telemetry will be broadcast</p>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Your live GPS coordinates will be immediately broadcast to the School Dispatch Center and all parents on Bus {bus?.busNumber}.
            </p>

            <form onSubmit={handleSendSos} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                  Emergency Message (Optional)
                </label>
                <input
                  type="text"
                  value={sosMessage}
                  onChange={(e) => setSosMessage(e.target.value)}
                  placeholder="e.g. Engine stall near Indiranagar"
                  className="w-full h-11 px-3.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowSosModal(false)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingSos}
                  className="h-11 px-5 text-xs sm:text-sm font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white transition-all shadow-sm"
                >
                  {sendingSos ? 'Sending...' : 'Confirm SOS Dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── QR Scanner Modal ──────────────────────────────────────────────── */}
      {showQrModal && (
        <Suspense fallback={null}>
          <QrScannerModal
            isOpen={showQrModal}
            onClose={() => setShowQrModal(false)}
            students={students}
            currentLat={bus?.currentLat}
            currentLng={bus?.currentLng}
            onBoardingSuccess={handleBoardingSuccess}
          />
        </Suspense>
      )}
    </NavigationLayout>
  )
}

export default DriverDashboard
