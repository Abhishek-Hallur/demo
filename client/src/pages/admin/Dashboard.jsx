import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bus as BusIcon,
  Compass,
  ExternalLink,
  Gauge,
  History,
  Map as MapIcon,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  GraduationCap,
  UserCheck,
  Route as RouteIcon,
  MapPin,
  X,
  Sliders,
  CheckCircle2,
  FileText,
  Megaphone,
} from 'lucide-react'
import NavigationLayout from '../../components/NavigationLayout'
import BusMap from '../../components/BusMap'
import RouteProgressStrip from '../../components/RouteProgressStrip'
import { useAuth } from '../../context/AuthContext'
import { useSocket, useSocketConnected } from '../../context/SocketContext'
import { formatDateTime, formatTime, normalizeId, sortStops } from '../../utils/trackingHelpers'

const ManageFleetPanel = lazy(() => import('../../components/admin/ManageFleetPanel'))
const AlertsPanel = lazy(() => import('../../components/admin/AlertsPanel'))
const TripReplayPanel = lazy(() => import('../../components/admin/TripReplayPanel'))
const AnalyticsPanel = lazy(() => import('../../components/admin/AnalyticsPanel'))
const AttendancePanel = lazy(() => import('../../components/admin/AttendancePanel'))
const ReportsPanel = lazy(() => import('../../components/admin/ReportsPanel'))
const NotificationsPanel = lazy(() => import('../../components/admin/NotificationsPanel'))

const PanelFallback = () => (
  <div className="bg-white border border-gray-200 rounded-xl p-12 text-center text-sm text-gray-500 font-mono">
    Loading SafeRide control module...
  </div>
)

/**
 * Admin Dashboard — Comprehensive Fleet Command Center & Transportation Management.
 */
const AdminDashboard = () => {
  const { user } = useAuth()
  const socket = useSocket()
  const isConnected = useSocketConnected()

  const [activeTab, setActiveTab] = useState('map')
  const [selectedBusId, setSelectedBusId] = useState(null)
  const [followBus, setFollowBus] = useState(false)

  const [buses, setBuses] = useState([])
  const [drivers, setDrivers] = useState([])
  const [routes, setRoutes] = useState([])
  const [stops, setStops] = useState([])
  const [students, setStudents] = useState([])
  const [parents, setParents] = useState([])
  const [alerts, setAlerts] = useState([])
  const [criticalBanners, setCriticalBanners] = useState([])
  const [overspeedLimit, setOverspeedLimit] = useState(40)
  const [recentActivities, setRecentActivities] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchAlertsOnly = useCallback(async () => {
    try {
      const alertsRes = await axios.get('/api/admin/alerts')
      setAlerts(alertsRes.data?.data ?? alertsRes.data ?? [])
    } catch {
      // Non-fatal
    }
  }, [])

  const fetchAllAdminData = useCallback(async () => {
    try {
      setLoading(true)
      const [
        busesRes,
        driversRes,
        routesRes,
        stopsRes,
        studentsRes,
        parentsRes,
        alertsRes,
        configRes,
      ] = await Promise.all([
        axios.get('/api/admin/buses'),
        axios.get('/api/admin/drivers'),
        axios.get('/api/admin/routes'),
        axios.get('/api/admin/stops'),
        axios.get('/api/admin/students'),
        axios.get('/api/admin/parents'),
        axios.get('/api/admin/alerts').catch(() => ({ data: { data: [] } })),
        axios.get('/api/admin/config').catch(() => ({ data: null })),
      ])

      const busesList = busesRes.data?.data ?? busesRes.data ?? []
      const driversList = driversRes.data?.data ?? driversRes.data ?? []
      const routesList = routesRes.data?.data ?? routesRes.data ?? []
      const stopsList = stopsRes.data?.data ?? stopsRes.data ?? []
      const studentsList = studentsRes.data?.data ?? studentsRes.data ?? []
      const parentsList = parentsRes.data?.data ?? parentsRes.data ?? []
      const alertsList = alertsRes.data?.data ?? alertsRes.data ?? []

      setBuses(busesList)
      setDrivers(driversList)
      setRoutes(routesList)
      setStops(stopsList)
      setStudents(studentsList)
      setParents(parentsList)
      setAlerts(alertsList)

      // Seed recent operational dispatch activities
      const seeded = [
        ...alertsList.map((a) => ({
          id: `alert-${normalizeId(a)}`,
          type: 'alert',
          severity: a.severity || 'medium',
          title: a.type ? a.type.replace('_', ' ').toUpperCase() : 'ALERT',
          message: a.message,
          timestamp: a.createdAt || new Date().toISOString(),
          isResolved: a.isResolved,
        })),
        ...busesList
          .filter((b) => b.tripStatus === 'on_trip')
          .map((b) => ({
            id: `trip-${normalizeId(b)}`,
            type: 'trip',
            severity: 'info',
            title: 'TRANSIT DISPATCH',
            message: `Bus ${b.busNumber} (${b.plateNumber || 'Fleet'}) actively on assigned route`,
            timestamp: b.lastUpdated || new Date().toISOString(),
            isResolved: false,
          })),
      ]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 10)

      setRecentActivities(seeded)

      const cfg = configRes.data?.data ?? configRes.data
      if (cfg && typeof cfg.overspeedLimitKmh === 'number') {
        setOverspeedLimit(cfg.overspeedLimitKmh)
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fleet administration data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAllAdminData()
  }, [fetchAllAdminData])

  const handleResolveAlert = useCallback(async (alertId) => {
    try {
      const res = await axios.patch(`/api/admin/alerts/${alertId}/resolve`)
      const updated = res.data?.data ?? res.data
      setAlerts((prev) =>
        prev.map((a) => (normalizeId(a) === alertId ? { ...a, ...updated, isResolved: true } : a))
      )
      toast.success('Incident alert marked as resolved')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resolve alert')
    }
  }, [])

  const handleUpdateOverspeedLimit = useCallback(async (newLimit) => {
    try {
      const res = await axios.put('/api/admin/config', {
        overspeedLimitKmh: newLimit,
      })
      const updated = res.data?.data ?? res.data
      if (updated && typeof updated.overspeedLimitKmh === 'number') {
        setOverspeedLimit(updated.overspeedLimitKmh)
      }
      toast.success(`Fleet overspeed limit updated to ${newLimit} km/h`)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update overspeed threshold')
    }
  }, [])

  // Socket.IO Listeners for Fleet Command
  useEffect(() => {
    if (!socket) return

    const handleBusLocation = (payload) => {
      if (!payload?.busId) return
      const busId = normalizeId(payload.busId)

      setBuses((prev) =>
        prev.map((b) => {
          if (normalizeId(b) !== busId) return b
          return {
            ...b,
            currentLat: payload.lat,
            currentLng: payload.lng,
            currentSpeed: payload.speed ?? 0,
            tripStatus: payload.tripStatus || 'on_trip',
            lastUpdated: payload.timestamp || new Date().toISOString(),
          }
        })
      )
    }

    const handleTripStarted = (payload) => {
      if (!payload?.busId) return
      const busId = normalizeId(payload.busId)

      setBuses((prev) =>
        prev.map((b) => {
          if (normalizeId(b) !== busId) return b
          return {
            ...b,
            tripStatus: 'on_trip',
            currentSpeed: 0,
            lastUpdated: payload.timestamp || new Date().toISOString(),
          }
        })
      )
      setRecentActivities((prev) => [
        {
          id: `trip-start-${Date.now()}`,
          type: 'trip',
          severity: 'info',
          title: 'TRIP COMMENCED',
          message: `Bus ${payload.busNumber || 'Fleet Vehicle'} departed on transit route`,
          timestamp: payload.timestamp || new Date().toISOString(),
          isResolved: false,
        },
        ...prev.slice(0, 19),
      ])
      toast.info(`Bus ${payload.busNumber || 'Fleet Vehicle'} started its route`)
    }

    const handleTripEnded = (payload) => {
      if (!payload?.busId) return
      const busId = normalizeId(payload.busId)

      setBuses((prev) =>
        prev.map((b) => {
          if (normalizeId(b) !== busId) return b
          return {
            ...b,
            tripStatus: 'idle',
            currentSpeed: 0,
            lastUpdated: payload.timestamp || new Date().toISOString(),
          }
        })
      )
      setRecentActivities((prev) => [
        {
          id: `trip-end-${Date.now()}`,
          type: 'trip',
          severity: 'info',
          title: 'TRIP COMPLETED',
          message: `Bus ${payload.busNumber || 'Fleet Vehicle'} concluded transit route`,
          timestamp: payload.timestamp || new Date().toISOString(),
          isResolved: false,
        },
        ...prev.slice(0, 19),
      ])
      toast.success(`Bus ${payload.busNumber || 'Fleet Vehicle'} completed its trip`)
    }

    const handleAlertNew = (payload) => {
      const incoming = payload?.alert || payload
      if (!incoming) return
      const incomingId = normalizeId(incoming)

      setAlerts((prev) => {
        if (incomingId && prev.some((a) => normalizeId(a) === incomingId)) return prev
        return [incoming, ...prev]
      })

      setRecentActivities((prev) => [
        {
          id: `alert-new-${Date.now()}`,
          type: 'alert',
          severity: incoming.severity || 'high',
          title: incoming.type ? incoming.type.replace('_', ' ').toUpperCase() : 'SAFETY ALERT',
          message: incoming.message || 'Operational alert raised',
          timestamp: incoming.createdAt || new Date().toISOString(),
          isResolved: false,
        },
        ...prev.slice(0, 19),
      ])

      const msg = incoming.message || 'Operational alert raised'
      if (incoming.severity === 'critical') {
        toast.error(msg)
      } else if (incoming.severity === 'high') {
        toast.warn(msg)
      } else {
        toast.info(msg)
      }
    }

    const handleAlertResolved = (payload) => {
      const alertId = normalizeId(payload?.alertId || payload?._id || payload)
      if (!alertId) return
      setAlerts((prev) =>
        prev.map((a) => (normalizeId(a) === alertId ? { ...a, isResolved: true } : a))
      )
      setRecentActivities((prev) =>
        prev.map((act) =>
          act.id.includes(alertId) ? { ...act, isResolved: true } : act
        )
      )
    }

    const handleSosAlert = (payload) => {
      const id = payload?.alertId || `sos-${Date.now()}`
      setCriticalBanners((prev) => {
        if (prev.some((b) => b.id === id)) return prev
        return [
          {
            id,
            alertId: payload?.alertId,
            kind: 'sos',
            title: `SOS Emergency Alert — Bus ${payload?.busNumber || 'Vehicle'}`,
            message: payload?.message || 'Emergency assistance requested by driver',
            lat: payload?.lat,
            lng: payload?.lng,
          },
          ...prev,
        ]
      })
      setRecentActivities((prev) => [
        {
          id: `sos-${Date.now()}`,
          type: 'sos',
          severity: 'critical',
          title: 'EMERGENCY SOS',
          message: payload?.message || `SOS Emergency signal triggered for Bus ${payload?.busNumber || ''}`,
          timestamp: new Date().toISOString(),
          isResolved: false,
        },
        ...prev.slice(0, 19),
      ])
      toast.error(`CRITICAL SOS: ${payload?.message || 'Driver emergency alert'}`, {
        autoClose: false,
      })
    }

    const handleMissedChildAlert = (payload) => {
      const id = `missed-${Date.now()}`
      const incoming = payload?.alert || payload
      const msg = incoming?.message || 'Students not deboarded at trip conclusion'
      const missed = payload?.missedStudents || incoming?.targetUsers || []

      setCriticalBanners((prev) => {
        if (prev.some((b) => b.id === id)) return prev
        return [
          {
            id,
            alertId: normalizeId(incoming),
            kind: 'missed_child',
            title: `Missed Child Warning — Bus ${payload?.busNumber || 'Vehicle'}`,
            message: msg,
            missedStudents: missed,
          },
          ...prev,
        ]
      })
      setRecentActivities((prev) => [
        {
          id: `missed-${Date.now()}`,
          type: 'alert',
          severity: 'critical',
          title: 'MISSED CHILD WARNING',
          message: msg,
          timestamp: new Date().toISOString(),
          isResolved: false,
        },
        ...prev.slice(0, 19),
      ])
      toast.error(`Missed Child Alert: ${msg}`, { autoClose: false })
    }

    socket.on('bus:location', handleBusLocation)
    socket.on('trip:started', handleTripStarted)
    socket.on('trip:ended', handleTripEnded)
    socket.on('alert:new', handleAlertNew)
    socket.on('alert:resolved', handleAlertResolved)
    socket.on('sos:alert', handleSosAlert)
    socket.on('missed_child:alert', handleMissedChildAlert)

    return () => {
      socket.off('bus:location', handleBusLocation)
      socket.off('trip:started', handleTripStarted)
      socket.off('trip:ended', handleTripEnded)
      socket.off('alert:new', handleAlertNew)
      socket.off('alert:resolved', handleAlertResolved)
      socket.off('sos:alert', handleSosAlert)
      socket.off('missed_child:alert', handleMissedChildAlert)
    }
  }, [socket])

  const unresolvedAlertsCount = useMemo(
    () => alerts.filter((a) => !a.isResolved).length,
    [alerts]
  )

  const fleetStats = useMemo(() => {
    const activeBuses = buses.filter((b) => b.tripStatus === 'on_trip')
    const idleBuses = buses.filter((b) => b.tripStatus !== 'on_trip')
    return {
      total: buses.length,
      active: activeBuses.length,
      idle: idleBuses.length,
      studentsCount: students.length,
      driversCount: drivers.length,
      unresolvedAlerts: unresolvedAlertsCount,
    }
  }, [buses, students, drivers, unresolvedAlertsCount])

  const focusedBus = useMemo(
    () => buses.find((b) => normalizeId(b) === normalizeId(selectedBusId)) || null,
    [buses, selectedBusId]
  )

  const getBusStops = useCallback(
    (busObj) => {
      if (!busObj?.routeId) return []
      const routeId = normalizeId(busObj.routeId)
      const r = routes.find((rt) => normalizeId(rt) === routeId)
      return sortStops(r?.stops || [])
    },
    [routes]
  )

  const mapStops = useMemo(() => {
    if (focusedBus) {
      const busStops = getBusStops(focusedBus)
      if (busStops.length > 0) return busStops
    }
    return sortStops(stops)
  }, [focusedBus, getBusStops, stops])

  const sidebarTabs = [
    { id: 'map', label: 'Live Fleet Map', icon: MapIcon },
    { id: 'attendance', label: 'Student Attendance', icon: Users },
    { id: 'trips', label: 'Trip Management & Replay', icon: History },
    { id: 'alerts', label: 'Safety Alerts & Incidents', icon: Bell, badge: unresolvedAlertsCount, badgeColor: 'amber' },
    { id: 'notifications', label: 'Broadcasts & Notices', icon: Megaphone },
    { id: 'fleet', label: 'Fleet & Entity Management', icon: BusIcon },
    { id: 'reports', label: 'Reports & Audits', icon: FileText },
    { id: 'analytics', label: 'Operational Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Safety Thresholds & Settings', icon: Settings },
  ]

  return (
    <NavigationLayout
      role="admin"
      title="Fleet Administration & Dispatch"
      subtitle="Real-time school bus tracking, fleet monitoring, safety thresholds & entity directory"
      breadcrumbs={['SafeRide', 'Administration', sidebarTabs.find((t) => t.id === activeTab)?.label || 'Overview']}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      tabs={sidebarTabs}
    >
      <div className="space-y-6">
        {/* ── Critical Alerts & SOS Banners ─────────────────────────────── */}
        {criticalBanners.map((banner) => (
          <div
            key={banner.id}
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-red-50 border border-red-200 rounded-2xl p-5 text-red-900 shadow-sm animate-in fade-in duration-200"
          >
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5 border border-red-500/30">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="font-bold text-xs tracking-wider uppercase text-red-300 font-mono">
                  {banner.title}
                </div>
                <p className="text-sm font-semibold text-red-900 leading-snug">{banner.message}</p>
                {typeof banner.lat === 'number' && typeof banner.lng === 'number' && (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${banner.lat}&mlon=${banner.lng}#map=16/${banner.lat}/${banner.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-red-600 hover:text-red-800 underline font-mono mt-1 transition-colors"
                  >
                    <span>View GPS coordinates on OpenStreetMap</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 pl-11 sm:pl-0">
              {banner.alertId && (
                <button
                  type="button"
                  onClick={() => {
                    handleResolveAlert(banner.alertId)
                    setCriticalBanners((prev) => prev.filter((b) => b.id !== banner.id))
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm min-h-[36px]"
                >
                  Mark Resolved
                </button>
              )}
              <button
                type="button"
                onClick={() => setCriticalBanners((prev) => prev.filter((b) => b.id !== banner.id))}
                className="p-2 rounded-xl text-gray-500 hover:text-white hover:bg-gray-100 transition-colors"
                aria-label="Dismiss banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}

        {/* ── Operational Metric Summary Cards (Spacious, 4-Deck Grid) ────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* 1. Active Fleet in Transit */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm hover:border-gray-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Fleet in Transit</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <BusIcon className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight">
                {fleetStats.active}
              </span>
              <span className="text-sm font-medium text-gray-500 font-mono">
                / {fleetStats.total} buses
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className={`w-2 h-2 rounded-full ${fleetStats.active > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              <span>{fleetStats.idle} parked at depot</span>
            </div>
          </div>

          {/* 2. Registered Students */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm hover:border-gray-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Students</span>
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight">
                {fleetStats.studentsCount}
              </span>
              <span className="text-sm font-medium text-gray-500">registered</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span>Assigned across routes & stops</span>
            </div>
          </div>

          {/* 3. Safety Incidents & Alerts */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm hover:border-gray-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Safety Status</span>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                fleetStats.unresolvedAlerts > 0 ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/10 text-emerald-400'
              }`}>
                <ShieldAlert className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`text-3xl font-bold font-mono tabular-nums tracking-tight ${
                fleetStats.unresolvedAlerts > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}>
                {fleetStats.unresolvedAlerts}
              </span>
              <span className="text-sm font-medium text-gray-500">
                {fleetStats.unresolvedAlerts === 1 ? 'open alert' : 'open alerts'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className={`w-2 h-2 rounded-full ${fleetStats.unresolvedAlerts > 0 ? 'bg-amber-400' : 'bg-emerald-400'}`} />
              <span>{fleetStats.unresolvedAlerts > 0 ? 'Action required in Alerts' : 'All systems normal'}</span>
            </div>
          </div>

          {/* 4. Active Drivers */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm hover:border-gray-200 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Certified Drivers</span>
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono text-gray-900 tabular-nums tracking-tight">
                {fleetStats.driversCount}
              </span>
              <span className="text-sm font-medium text-gray-500">assigned</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span>School bus transit operations</span>
            </div>
          </div>
        </div>

        {/* ── TAB: Live Fleet Map ─────────────────────────────────────────── */}
        {activeTab === 'map' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-gray-200 p-4 sm:p-5 rounded-2xl shadow-sm">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Filter Bus:</span>
                <select
                  value={selectedBusId || ''}
                  onChange={(e) => {
                    setSelectedBusId(e.target.value || null)
                    setFollowBus(Boolean(e.target.value))
                  }}
                  className="h-10 px-3.5 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-gray-900/10"
                >
                  <option value="">All Fleet Buses</option>
                  {buses.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.busNumber} ({b.plateNumber || 'Fleet'}) — {b.tripStatus === 'on_trip' ? 'Live on Route' : 'Stationary'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFollowBus((v) => !v)}
                  className={`h-10 px-4 text-xs font-semibold rounded-xl border transition-all flex items-center gap-2 ${
                    followBus
                      ? 'bg-gray-900 text-white border-teal-500 shadow-sm'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>{followBus ? 'Auto-Track: Active' : 'Auto-Track: Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={fetchAllAdminData}
                  className="h-10 px-3.5 text-gray-600 hover:text-gray-900 rounded-xl bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors flex items-center gap-2 text-xs font-medium"
                  title="Refresh fleet telemetry"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>

            {/* Prominent Multi-bus Map */}
            <div className="rounded-2xl overflow-hidden border border-gray-200 shadow-md">
              <BusMap
                buses={buses}
                stops={mapStops}
                height="540px"
                followBus={followBus}
                selectedBusId={selectedBusId}
                onSelectBus={(b) => {
                  setSelectedBusId(normalizeId(b))
                  setFollowBus(true)
                }}
              />
            </div>

            {/* ── Recent Operational Activity Feed ──────────────────────────── */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-teal-400 animate-ping" />
                  <div>
                    <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-amber-600" />
                      <span>Live Dispatch & Activity Stream</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Real-time chronological log of trip departures, student checkpoints, and safety alerts
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="px-3 py-1 rounded-full bg-gray-50 border border-gray-200 text-gray-500 font-mono">
                    {recentActivities.length} operational events logged
                  </span>
                </div>
              </div>

              {recentActivities.length === 0 ? (
                <div className="py-10 text-center bg-gray-50 rounded-xl border border-gray-100 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-amber-600 mx-auto opacity-70" />
                  <p className="text-sm font-semibold text-gray-900">All Fleet Operations Nominal</p>
                  <p className="text-xs text-gray-500 max-w-md mx-auto">
                    No safety infractions, overspeed alerts, or route deviations logged. Vehicles are operating within designated schedule corridors.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-white">
                  {recentActivities.slice(0, 8).map((act) => {
                    const isCritical = act.severity === 'critical' || act.type === 'sos'
                    const isWarn = act.severity === 'high' || act.type === 'alert'
                    return (
                      <div
                        key={act.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/80 transition-colors"
                      >
                        <div className="flex items-start sm:items-center gap-3.5">
                          <div
                            className={`p-2.5 rounded-xl shrink-0 mt-0.5 sm:mt-0 ${
                              isCritical
                                ? 'bg-red-500/20 text-red-400'
                                : isWarn
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-gray-100 text-gray-900'
                            }`}
                          >
                            {isCritical ? (
                              <AlertTriangle className="w-4 h-4" />
                            ) : isWarn ? (
                              <ShieldAlert className="w-4 h-4" />
                            ) : (
                              <BusIcon className="w-4 h-4" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold font-mono tracking-wide text-gray-900">
                                {act.title}
                              </span>
                              {act.isResolved && (
                                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                  Resolved
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{act.message}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[11px] font-mono text-gray-500 block">
                            {formatDateTime(act.timestamp)}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB: Student Attendance Overview ────────────────────────────── */}
        {activeTab === 'attendance' && (
          <Suspense fallback={<PanelFallback />}>
            <AttendancePanel />
          </Suspense>
        )}

        {/* ── TAB: Fleet & Entity Management ──────────────────────────────── */}
        {activeTab === 'fleet' && (
          <Suspense fallback={<PanelFallback />}>
            <ManageFleetPanel
              buses={buses}
              drivers={drivers}
              routes={routes}
              stops={stops}
              students={students}
              parents={parents}
              onRefreshAll={fetchAllAdminData}
            />
          </Suspense>
        )}

        {/* ── TAB: Trip Management & Historical Replay ─────────────────────── */}
        {activeTab === 'trips' && (
          <Suspense fallback={<PanelFallback />}>
            <TripReplayPanel />
          </Suspense>
        )}

        {/* ── TAB: Safety Alerts & Incidents ──────────────────────────────── */}
        {activeTab === 'alerts' && (
          <Suspense fallback={<PanelFallback />}>
            <AlertsPanel
              alerts={alerts}
              buses={buses}
              overspeedLimit={overspeedLimit}
              onUpdateOverspeedLimit={handleUpdateOverspeedLimit}
              onResolveAlert={handleResolveAlert}
              onRefreshAlerts={fetchAlertsOnly}
            />
          </Suspense>
        )}

        {/* ── TAB: Broadcast Announcements & Notices ──────────────────────── */}
        {activeTab === 'notifications' && (
          <Suspense fallback={<PanelFallback />}>
            <NotificationsPanel buses={buses} />
          </Suspense>
        )}

        {/* ── TAB: Official Operational Reports & Audits ───────────────────── */}
        {activeTab === 'reports' && (
          <Suspense fallback={<PanelFallback />}>
            <ReportsPanel />
          </Suspense>
        )}

        {/* ── TAB: Operational Analytics ──────────────────────────────────── */}
        {activeTab === 'analytics' && (
          <Suspense fallback={<PanelFallback />}>
            <AnalyticsPanel />
          </Suspense>
        )}

        {/* ── TAB: System Settings ────────────────────────────────────────── */}
        {activeTab === 'settings' && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6 max-w-4xl">
            <div className="border-b border-gray-200 pb-4">
              <h3 className="text-lg font-bold text-gray-900 tracking-tight">Transportation Safety Settings</h3>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Configure real-time algorithmic thresholds for the SafeRide telemetry and safety monitor
              </p>
            </div>

            <div className="space-y-6 divide-y divide-white/[0.06]">
              {/* Overspeed Setting */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-gray-900">Speed Monitoring Limit</div>
                  <div className="text-xs text-gray-500 max-w-lg">
                    Vehicles exceeding this speed will automatically generate a high-severity alert for immediate dispatch review.
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <input
                    type="number"
                    min={20}
                    max={120}
                    value={overspeedLimit}
                    onChange={(e) => setOverspeedLimit(Number(e.target.value))}
                    className="w-24 h-10 px-3.5 text-xs bg-gray-50 border border-gray-200 rounded-xl text-gray-900 font-mono font-bold focus:border-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900/10"
                  />
                  <span className="text-xs text-gray-500 font-mono">km/h</span>
                  <button
                    type="button"
                    onClick={() => handleUpdateOverspeedLimit(overspeedLimit)}
                    className="h-10 px-4 text-xs font-semibold rounded-xl bg-gray-900 hover:bg-gray-800 text-white transition-all shadow-sm"
                  >
                    Save
                  </button>
                </div>
              </div>

              {/* Geofence Threshold */}
              <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-gray-900">Approaching Stop Geofence Distance</div>
                  <div className="text-xs text-gray-500 max-w-lg">
                    Notifies parents when the school bus is within ~5 minutes or 1,500 meters of their assigned stop.
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-gray-900 px-3 py-1.5 rounded-lg bg-amber-50 border border-gray-200 shrink-0">
                  1,500 m (~5 min)
                </span>
              </div>

              {/* School Arrival Geofence */}
              <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-gray-900">School Arrival Geofence Radius</div>
                  <div className="text-xs text-gray-500 max-w-lg">
                    Fires a confirmed school arrival alert when the bus comes within 200 meters of the final school destination.
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-gray-900 px-3 py-1.5 rounded-lg bg-amber-50 border border-gray-200 shrink-0">
                  200 meters
                </span>
              </div>

              {/* Route Deviation Radius */}
              <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-gray-900">Lateral Route Deviation Tolerance</div>
                  <div className="text-xs text-gray-500 max-w-lg">
                    Detects when a bus strays perpendicular to its designated stop polyline corridor.
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-amber-300 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 shrink-0">
                  200 meters
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </NavigationLayout>
  )
}

export default AdminDashboard
