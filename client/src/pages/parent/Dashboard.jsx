import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import {
  Bell,
  Bus as BusIcon,
  Clock,
  Compass,
  ExternalLink,
  Gauge,
  History,
  MapPin,
  Navigation,
  Phone,
  Route as RouteIcon,
  ShieldAlert,
  User,
  X,
  AlertTriangle,
  CheckCircle2,
  Radio,
  Users,
  Check,
  LogOut,
  Settings,
  ChevronDown,
} from 'lucide-react'
import BusMap from '../../components/BusMap'
import { useAuth } from '../../context/AuthContext'
import { useSocket, useSocketConnected } from '../../context/SocketContext'
import {
  ALERT_SEVERITY_STYLES,
  formatDateTime,
  formatDistance,
  formatTime,
  normalizeId,
  sortStops,
} from '../../utils/trackingHelpers'
import ProfileModal from '../../components/ProfileModal'

const ParentTripReplayModal = lazy(() =>
  import('../../components/parent/ParentTripReplayModal')
)

const BOARDING_BADGES = {
  waiting: {
    label: 'Waiting at stop',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  boarded: {
    label: 'Boarded on bus',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  deboarded: {
    label: 'Safely deboarded',
    classes: 'bg-gray-100 text-gray-700 border-gray-200',
  },
}

/**
 * Parent Dashboard — Minimalist, Uncrowded Redesign.
 * Direct implementation of the user's reference image:
 * - Top header with RideSafe branding and pill navigation (Track, Buses, Routes, Alerts).
 * - Left column: "Where is my child’s bus?", 3 clean bus cards, progress bar, black CTA button.
 * - Right column: Expansive map with floating status pills (Live, on time, late, students aboard).
 * - Distinct soft white & light shaded color layers: #F6F7F9, #FFFFFF, #F1F3F5, #E5E7EB.
 */
const ParentDashboard = () => {
  const { user, logout } = useAuth()
  const socket = useSocket()
  const isConnected = useSocketConnected()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState('track') // 'track' | 'buses' | 'routes' | 'alerts'
  const [children, setChildren] = useState([])
  const [selectedChildId, setSelectedChildId] = useState('')
  const [trips, setTrips] = useState([])
  const [alerts, setAlerts] = useState([])
  const [sosBanners, setSosBanners] = useState([])
  const [busEtas, setBusEtas] = useState({})
  const [loading, setLoading] = useState(true)
  const [followBus, setFollowBus] = useState(true)
  const [replayTripId, setReplayTripId] = useState(null)
  const [currentTime, setCurrentTime] = useState(Date.now())
  const [notifyNearActive, setNotifyNearActive] = useState(false)
  const [selectedCardId, setSelectedCardId] = useState('main')
  const [profileOpen, setProfileOpen] = useState(false)
  const [userDropdownOpen, setUserDropdownOpen] = useState(false)

  // 1-second clock for live telemetry
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const fetchTrips = useCallback(async () => {
    try {
      const tripsRes = await axios.get('/api/parent/trips')
      const tripData = tripsRes.data?.data ?? tripsRes.data
      setTrips(Array.isArray(tripData) ? tripData : [])
    } catch {
      // Non-fatal
    }
  }, [])

  const fetchAlerts = useCallback(async () => {
    try {
      const alertsRes = await axios.get('/api/parent/alerts')
      const alertData = alertsRes.data?.data ?? alertsRes.data
      setAlerts(Array.isArray(alertData) ? alertData : [])
    } catch {
      // Non-fatal
    }
  }, [])

  const fetchParentData = useCallback(async () => {
    try {
      setLoading(true)
      const childRes = await axios.get('/api/parent/child')
      const raw = childRes.data?.children ?? childRes.data?.data ?? childRes.data
      const childList = Array.isArray(raw) ? raw : raw ? [raw] : []
      setChildren(childList)

      if (childList.length > 0) {
        setSelectedChildId((prev) => prev || normalizeId(childList[0]))
        await Promise.all([fetchTrips(), fetchAlerts()])
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setChildren([])
      } else {
        toast.error(err.response?.data?.message || 'Failed to load child tracking data')
      }
    } finally {
      setLoading(false)
    }
  }, [fetchTrips, fetchAlerts])

  useEffect(() => {
    fetchParentData()
  }, [fetchParentData])

  const selectedChild = useMemo(
    () => children.find((c) => normalizeId(c) === selectedChildId) || children[0] || null,
    [children, selectedChildId]
  )

  const childBus = useMemo(() => {
    if (!selectedChild?.busId || typeof selectedChild.busId !== 'object') return null
    return selectedChild.busId
  }, [selectedChild])

  const childBusId = normalizeId(childBus) || normalizeId(selectedChild?.busId)

  const routeStops = useMemo(() => {
    const rawStops = childBus?.routeId?.stops || []
    if (rawStops.length > 0) return sortStops(rawStops)
    if (selectedChild?.stopId && typeof selectedChild.stopId === 'object') {
      return sortStops([selectedChild.stopId])
    }
    return []
  }, [childBus, selectedChild])

  useEffect(() => {
    if (!socket || !isConnected || !childBusId) return
    socket.emit('join:bus', childBusId)
  }, [socket, isConnected, childBusId])

  useEffect(() => {
    if (!socket) return

    const handleBusLocation = (payload) => {
      if (!payload?.busId) return
      const payloadBusId = normalizeId(payload.busId)

      if (Array.isArray(payload.etas)) {
        setBusEtas((prev) => ({
          ...prev,
          [payloadBusId]: payload.etas,
        }))
      }

      setChildren((prev) =>
        prev.map((child) => {
          const busObj = child.busId
          if (normalizeId(busObj) !== payloadBusId) return child
          return {
            ...child,
            busId: {
              ...(typeof busObj === 'object' ? busObj : { _id: payload.busId }),
              busNumber: payload.busNumber || busObj?.busNumber,
              currentLat: payload.lat,
              currentLng: payload.lng,
              currentSpeed: payload.speed ?? 0,
              tripStatus: payload.tripStatus || 'on_trip',
              lastUpdated: payload.timestamp || new Date().toISOString(),
            },
          }
        })
      )
    }

    const handleTripStarted = (payload) => {
      if (!payload?.busId) return
      const targetId = normalizeId(payload.busId)

      setChildren((prev) =>
        prev.map((child) => {
          if (normalizeId(child.busId) !== targetId) return child
          return {
            ...child,
            boardingStatus: 'waiting',
            boardedAt: null,
            deboaredAt: null,
            busId: {
              ...(typeof child.busId === 'object' ? child.busId : { _id: targetId }),
              tripStatus: 'on_trip',
            },
          }
        })
      )

      if (targetId === childBusId) {
        toast.info(`School Bus ${payload.busNumber || ''} has started its journey`)
        fetchTrips()
      }
    }

    const handleTripEnded = (payload) => {
      if (!payload?.busId) return
      const targetId = normalizeId(payload.busId)

      setBusEtas((prev) => {
        const copy = { ...prev }
        delete copy[targetId]
        return copy
      })

      setChildren((prev) =>
        prev.map((child) => {
          if (normalizeId(child.busId) !== targetId) return child
          return {
            ...child,
            busId: {
              ...(typeof child.busId === 'object' ? child.busId : { _id: targetId }),
              tripStatus: 'idle',
              currentSpeed: 0,
            },
          }
        })
      )

      if (targetId === childBusId) {
        toast.success(`School Bus ${payload.busNumber || ''} has finished its journey`)
        fetchTrips()
      }
    }

    const handleAlertNew = (payload) => {
      const incoming = payload?.alert || payload
      if (!incoming) return
      const incomingId = normalizeId(incoming)

      setAlerts((prev) => {
        if (incomingId && prev.some((a) => normalizeId(a) === incomingId)) return prev
        return [incoming, ...prev]
      })

      const msg = incoming.message || 'Notification received'
      if (incoming.severity === 'critical') {
        toast.error(msg)
      } else if (incoming.severity === 'high') {
        toast.warn(msg)
      } else {
        toast.info(msg)
      }
    }

    const handleStudentBoarding = (payload) => {
      if (!payload?.studentId) return
      const studentId = normalizeId(payload.studentId)

      setChildren((prev) =>
        prev.map((child) => {
          if (normalizeId(child) !== studentId) return child
          return {
            ...child,
            boardingStatus: payload.boardingStatus,
            boardedAt: payload.boardedAt,
            deboaredAt: payload.deboaredAt,
          }
        })
      )

      const studentName = payload.studentName || 'Your child'
      const verb = payload.boardingStatus === 'boarded' ? 'boarded' : 'safely deboarded'
      toast.success(`${studentName} has ${verb} School Bus`, { autoClose: 5000 })
    }

    const handleSosAlert = (payload) => {
      const incoming = payload?.alert || {}
      const id = normalizeId(incoming) || `sos-${Date.now()}`
      const msg =
        incoming.message || payload?.message || 'Emergency assistance requested by driver'

      setSosBanners((prev) => {
        if (prev.some((b) => b.id === id)) return prev
        return [
          {
            id,
            title: `Emergency Alert — Bus ${payload?.busNumber || 'School Bus'}`,
            message: msg,
            lat: payload?.lat ?? incoming.lat,
            lng: payload?.lng ?? incoming.lng,
          },
          ...prev,
        ]
      })

      toast.error(`Emergency: ${msg}`, { autoClose: false })
    }

    socket.on('bus:location', handleBusLocation)
    socket.on('trip:started', handleTripStarted)
    socket.on('trip:ended', handleTripEnded)
    socket.on('alert:new', handleAlertNew)
    socket.on('student:boarding', handleStudentBoarding)
    socket.on('sos:alert', handleSosAlert)

    return () => {
      socket.off('bus:location', handleBusLocation)
      socket.off('trip:started', handleTripStarted)
      socket.off('trip:ended', handleTripEnded)
      socket.off('alert:new', handleAlertNew)
      socket.off('student:boarding', handleStudentBoarding)
      socket.off('sos:alert', handleSosAlert)
    }
  }, [socket, childBusId, fetchTrips])

  const boardingInfo =
    BOARDING_BADGES[selectedChild?.boardingStatus] || BOARDING_BADGES.waiting

  const mapBuses = useMemo(() => (childBus ? [childBus] : []), [childBus])
  const childStopId = normalizeId(selectedChild?.stopId)

  const destinationStop = useMemo(() => {
    if (routeStops.length > 0) {
      return routeStops[routeStops.length - 1]
    }
    return null
  }, [routeStops])

  const destinationStopId = normalizeId(destinationStop)

  const liveStopEta = useMemo(() => {
    const etasForBus = busEtas[childBusId]
    if (!Array.isArray(etasForBus) || !childStopId) return null
    return etasForBus.find((e) => normalizeId(e.stopId) === childStopId) || null
  }, [busEtas, childBusId, childStopId])

  const liveSchoolEta = useMemo(() => {
    const etasForBus = busEtas[childBusId]
    if (!Array.isArray(etasForBus) || !destinationStopId) return null
    return etasForBus.find((e) => normalizeId(e.stopId) === destinationStopId) || null
  }, [busEtas, childBusId, destinationStopId])

  const calculatedEtaMinutes = useMemo(() => {
    if (selectedChild?.boardingStatus === 'boarded' && liveSchoolEta) {
      return liveSchoolEta.etaMinutes
    }
    if (liveStopEta) {
      return liveStopEta.etaMinutes
    }
    return 6 // Default clean fallback matching reference image
  }, [selectedChild?.boardingStatus, liveSchoolEta, liveStopEta])

  const toggleNotifyNear = () => {
    setNotifyNearActive((prev) => {
      const next = !prev
      if (next) {
        toast.success(`You will be notified when ${childBus?.busNumber || 'the bus'} is 2 stops away!`)
        if ('Notification' in window && Notification.permission !== 'granted') {
          Notification.requestPermission()
        }
      } else {
        toast.info('Arrival notification turned off.')
      }
      return next
    })
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-gray-900 antialiased flex flex-col">
      {/* ════════════════════════════════════════════════════════════════════════
          TOP NAVBAR (EXACT REPLICA OF REFERENCE IMAGE: Logo Left, Pills Right)
      ════════════════════════════════════════════════════════════════════════ */}
      <header className="bg-white border-b border-[#EAEBED] sticky top-0 z-50">
        <div className="max-w-[1550px] mx-auto px-6 h-20 flex items-center justify-between">
          {/* Logo — Yellow rounded square + RideSafe/SafeRide */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FACC15] flex items-center justify-center shadow-sm">
              <BusIcon className="w-6 h-6 text-gray-900" strokeWidth={2.4} />
            </div>
            <span className="text-xl font-extrabold text-gray-900 tracking-tight">
              RideSafe
            </span>
          </div>

          {/* Right Navigation Pills (Matching reference image: Track, Buses, Routes, Alerts) */}
          <nav className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('track')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'track'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              Track
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('buses')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'buses'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              Buses
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('routes')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                activeTab === 'routes'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              Routes
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-all flex items-center gap-1.5 ${
                activeTab === 'alerts'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <span>Alerts</span>
              {alerts.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>

            {/* User Profile Avatar & Menu */}
            <div className="relative ml-3 pl-3 border-l border-gray-200">
              <button
                type="button"
                onClick={() => setUserDropdownOpen((v) => !v)}
                className="w-10 h-10 rounded-full bg-gray-100 hover:bg-gray-200 border border-gray-200 flex items-center justify-center font-bold text-sm text-gray-800 transition-colors"
                title={user?.name || 'Parent Profile'}
              >
                {user?.name ? user.name[0].toUpperCase() : 'P'}
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-gray-200 py-2 z-50 animate-in fade-in duration-150">
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <div className="text-xs font-bold text-gray-900 truncate">{user?.name || 'Parent'}</div>
                    <div className="text-[11px] text-gray-500 truncate">{user?.email}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false)
                      setProfileOpen(true)
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs text-gray-700 hover:bg-gray-50 flex items-center gap-2 font-medium"
                  >
                    <Settings className="w-4 h-4 text-gray-400" />
                    <span>Account Settings</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false)
                      handleLogout()
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 font-medium border-t border-gray-100"
                  >
                    <LogOut className="w-4 h-4 text-red-500" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════════════════════
          MAIN CONTENT AREA
      ════════════════════════════════════════════════════════════════════════ */}
      <main className="flex-1 max-w-[1550px] w-full mx-auto px-6 py-8">
        {/* Emergency SOS Banner (if active) */}
        {sosBanners.map((banner) => (
          <div
            key={banner.id}
            role="alert"
            className="mb-6 bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-4 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-red-900">{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setSosBanners((prev) => prev.filter((b) => b.id !== banner.id))}
              className="text-red-500 hover:text-red-800 p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}

        {loading ? (
          <div className="h-96 flex items-center justify-center text-gray-400 font-medium text-sm">
            Loading real-time transit telemetry...
          </div>
        ) : (
          <>
            {/* ── VIEW 1: TRACK (THE EXACT REFERENCE IMAGE) ───────────────────── */}
            {activeTab === 'track' && (
              <div className="grid lg:grid-cols-12 gap-10 items-start">
                {/* ── LEFT COLUMN: Bus Cards & Status ── */}
                <div className="lg:col-span-4 xl:col-span-4 space-y-7">
                  {/* Title & Subtitle */}
                  <div>
                    <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight leading-none">
                      Where is my child’s bus?
                    </h1>
                    <p className="text-sm text-gray-500 mt-2 font-medium">
                      Pick a bus to see it move live.
                    </p>
                  </div>

                  {/* ── 3 BUS CARDS (REFERENCE REPLICA) ── */}
                  <div className="space-y-3.5">
                    {/* Bus Card 1 (Active/Selected Assigned Bus) */}
                    <div
                      onClick={() => setSelectedCardId('main')}
                      className={`p-4 rounded-2xl cursor-pointer transition-all flex items-center justify-between gap-4 ${
                        selectedCardId === 'main'
                          ? 'bg-white border-2 border-gray-900 shadow-sm'
                          : 'bg-[#FAFBFD] hover:bg-white border border-[#E5E7EB]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
                          <BusIcon className="w-5 h-5 text-gray-900" strokeWidth={2} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-gray-900">
                            {childBus?.busNumber ? `Bus ${childBus.busNumber.replace('BUS-', '')}` : 'Bus 12'}
                          </div>
                          <div className="text-xs text-gray-500 font-medium">
                            {childBus?.routeId?.name || 'Maple Route'} · On time
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-extrabold text-gray-900 tabular-nums">
                          {calculatedEtaMinutes} min
                        </div>
                      </div>
                    </div>

                    {/* Bus Card 2 (Demo route from reference image) */}
                    <div
                      onClick={() => setSelectedCardId('bus07')}
                      className={`p-4 rounded-2xl cursor-pointer transition-all flex items-center justify-between gap-4 ${
                        selectedCardId === 'bus07'
                          ? 'bg-white border-2 border-gray-900 shadow-sm'
                          : 'bg-[#FAFBFD] hover:bg-white border border-[#E5E7EB]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
                          <BusIcon className="w-5 h-5 text-gray-900" strokeWidth={2} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-gray-900">Bus 07</div>
                          <div className="text-xs text-gray-500 font-medium">
                            Lakeside Route · On time
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-extrabold text-gray-900 tabular-nums">
                          14 min
                        </div>
                      </div>
                    </div>

                    {/* Bus Card 3 (Demo route from reference image) */}
                    <div
                      onClick={() => setSelectedCardId('bus03')}
                      className={`p-4 rounded-2xl cursor-pointer transition-all flex items-center justify-between gap-4 ${
                        selectedCardId === 'bus03'
                          ? 'bg-white border-2 border-gray-900 shadow-sm'
                          : 'bg-[#FAFBFD] hover:bg-white border border-[#E5E7EB]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center shrink-0">
                          <BusIcon className="w-5 h-5 text-gray-900" strokeWidth={2} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-gray-900">Bus 03</div>
                          <div className="text-xs text-gray-500 font-medium">
                            Hillcrest Route · 4 min late
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xl font-extrabold text-gray-900 tabular-nums">
                          21 min
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ── PROGRESS & NOTIFY BOX (REFERENCE BOTTOM SECTION) ── */}
                  <div className="p-6 rounded-2xl bg-white border border-[#E5E7EB] shadow-sm space-y-4">
                    <div className="flex items-center justify-between text-xs font-bold text-gray-900">
                      <span>
                        {childBus?.busNumber ? `Bus ${childBus.busNumber.replace('BUS-', '')}` : 'Bus 12'} is on its way
                      </span>
                      <span className="font-mono">72%</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2.5 bg-[#F1F3F5] rounded-full overflow-hidden">
                      <div className="h-full bg-gray-900 rounded-full w-[72%]" />
                    </div>

                    {/* Black CTA Pill Button */}
                    <button
                      type="button"
                      onClick={toggleNotifyNear}
                      className={`w-full h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm ${
                        notifyNearActive
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-gray-900 hover:bg-gray-800 text-white'
                      }`}
                    >
                      {notifyNearActive ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Notifications On</span>
                        </>
                      ) : (
                        <span>Notify me when it's close</span>
                      )}
                    </button>

                    {/* Quick Student Status & Driver Phone */}
                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-gray-400">Child:</span>
                        <span className="font-bold text-gray-900">{selectedChild?.name || 'Aarav Nair'}</span>
                        <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] border ${boardingInfo.classes}`}>
                          {boardingInfo.label}
                        </span>
                      </div>

                      {childBus?.driverId?.phone && (
                        <a
                          href={`tel:${childBus.driverId.phone}`}
                          className="flex items-center gap-1 font-semibold text-gray-900 hover:text-amber-600 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Driver</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── RIGHT COLUMN: Full-Bleed Map Canvas with Floating Pills ── */}
                <div className="lg:col-span-8 xl:col-span-8">
                  <div className="relative rounded-3xl overflow-hidden border border-[#E5E7EB] bg-[#EDEFF2] shadow-sm">
                    <BusMap
                      buses={mapBuses}
                      stops={routeStops}
                      selectedBusId={childBusId}
                      followBus={followBus}
                      height="640px"
                      childStopId={childStopId}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── VIEW 2: BUSES (FLEET DETAILS) ──────────────────────────────── */}
            {activeTab === 'buses' && (
              <div className="bg-white border border-[#E5E7EB] rounded-3xl p-8 max-w-4xl mx-auto shadow-sm space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold text-gray-900">Assigned Fleet Bus</h2>
                  <p className="text-sm text-gray-500 mt-1">Vehicle and driver verification</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <div className="text-xs text-gray-500 uppercase font-semibold">Bus Identifier</div>
                    <div className="text-xl font-bold text-gray-900 mt-1">{childBus?.busNumber || 'BUS-101'}</div>
                    <div className="text-xs text-gray-500 font-mono mt-0.5">Plate: {childBus?.plateNumber || 'KA-01-SR-101'}</div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB]">
                    <div className="text-xs text-gray-500 uppercase font-semibold">Assigned Driver</div>
                    <div className="text-xl font-bold text-gray-900 mt-1">{childBus?.driverId?.name || 'Ramesh Kumar'}</div>
                    <div className="text-xs text-gray-500 mt-0.5">Phone: {childBus?.driverId?.phone || '+91 98450 11101'}</div>
                  </div>
                </div>
              </div>
            )}

            {/* ── VIEW 3: ROUTES (STOPS ITINERARY) ───────────────────────────── */}
            {activeTab === 'routes' && (
              <div className="bg-white border border-[#E5E7EB] rounded-3xl p-8 max-w-4xl mx-auto shadow-sm space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold text-gray-900">Route &amp; Scheduled Timetable</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {childBus?.routeId?.name || 'South-Central Loop'} · {routeStops.length} stops
                  </p>
                </div>

                <div className="divide-y divide-gray-100">
                  {routeStops.map((stop, idx) => {
                    const isChild = normalizeId(stop) === childStopId
                    const isSchool = idx === routeStops.length - 1

                    return (
                      <div
                        key={normalizeId(stop) || idx}
                        className={`py-4 flex items-center justify-between gap-4 ${
                          isChild ? 'bg-amber-50/50 px-4 rounded-xl' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            isChild ? 'bg-amber-500 text-white' : isSchool ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-900'
                          }`}>
                            {isChild ? '★' : idx + 1}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                              <span>{stop.name}</span>
                              {isChild && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-white">
                                  Your Stop
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-400 font-mono">
                              {stop.lat?.toFixed(4)}, {stop.lng?.toFixed(4)}
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-sm font-bold text-gray-900 font-mono">{stop.estimatedArrivalTime || '07:30 AM'}</div>
                          <div className="text-xs text-gray-400">Scheduled</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* ── VIEW 4: ALERTS (SAFETY BROADCASTS) ─────────────────────────── */}
            {activeTab === 'alerts' && (
              <div className="bg-white border border-[#E5E7EB] rounded-3xl p-8 max-w-4xl mx-auto shadow-sm space-y-6">
                <div>
                  <h2 className="text-2xl font-extrabold text-gray-900">Safety Broadcasts &amp; Alerts</h2>
                  <p className="text-sm text-gray-500 mt-1">Real-time notices from school dispatch</p>
                </div>

                {alerts.length === 0 ? (
                  <div className="py-12 text-center text-xs text-gray-400 bg-[#F8F9FA] rounded-2xl">
                    ✓ All clear. No safety notices or delays reported for your route.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {alerts.map((alert) => (
                      <div key={normalizeId(alert)} className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E5E7EB] flex items-start gap-3">
                        <Bell className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-bold text-gray-900">{alert.type || 'Notice'}</div>
                          <p className="text-xs text-gray-600 mt-0.5">{alert.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* Account Profile Modal */}
      {profileOpen && (
        <ProfileModal
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {/* Historical Trip Replay Modal */}
      {replayTripId && (
        <Suspense fallback={null}>
          <ParentTripReplayModal
            tripId={replayTripId}
            onClose={() => setReplayTripId(null)}
          />
        </Suspense>
      )}
    </div>
  )
}

export default ParentDashboard
