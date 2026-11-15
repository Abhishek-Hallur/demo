import React, { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#131826',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  borderRadius: '10px',
  color: '#f8fafc',
  fontSize: '12px',
  boxShadow: '0 12px 24px rgba(0,0,0,0.6), 0 0 16px rgba(59, 130, 246, 0.15)',
}

const ALERT_TYPE_COLORS = {
  sos: 'bg-rose-500',
  missed_child: 'bg-red-500',
  overspeed: 'bg-amber-500',
  deviation: 'bg-amber-400',
  geofence: 'bg-blue-500',
}

/**
 * AnalyticsPanel — Fleet Performance & Safety Insights.
 * Hierarchy: 4 uniform KPI cards -> 2/3 primary delay chart + 1/3 alert breakdown list -> 2 secondary charts.
 */
const AnalyticsPanel = () => {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axios.get('/api/admin/analytics')
      const payload = res.data?.data ?? res.data
      setAnalytics(payload || null)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fleet analytics')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  const summary = analytics?.summary || {}
  const avgDelayPerRoute = Array.isArray(analytics?.avgDelayPerRoute)
    ? analytics.avgDelayPerRoute
    : []
  const overspeedPerDriver = Array.isArray(analytics?.overspeedPerDriver)
    ? analytics.overspeedPerDriver
    : []
  const tripsPerDay = Array.isArray(analytics?.tripsPerDay) ? analytics.tripsPerDay : []
  const alertsByType = Array.isArray(analytics?.alertsByType)
    ? analytics.alertsByType.filter((item) => (item.count ?? item.value ?? 0) > 0)
    : []

  const alertBreakdown = useMemo(() => {
    const items = alertsByType.map((item) => {
      const rawKey = String(item.type || item.name || 'other')
      return {
        key: rawKey,
        label: rawKey.replace('_', ' '),
        count: item.count ?? item.value ?? 0,
      }
    })
    const maxCount = Math.max(1, ...items.map((i) => i.count))
    return items.map((i) => ({
      ...i,
      pct: Math.round((i.count / maxCount) * 100),
    }))
  }, [alertsByType])

  const criticalIncidentsTotal =
    (summary.overspeedCount ?? 0) +
    (summary.deviationCount ?? 0) +
    (summary.missedChildCount ?? 0) +
    (summary.sosCount ?? 0)

  return (
    <div className="space-y-6">
      {/* ── Header Bar ───────────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
            <BarChart3 className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-gray-900 ">
              Fleet Analytics & Safety Insights
            </h2>
            <p className="text-xs text-gray-500">
              Schedule adherence, driver overspeed trends, trip volume, and safety breakdown
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchAnalytics}
          disabled={loading}
          className="h-10 flex items-center gap-2 px-4 rounded-xl bg-gray-50 border border-gray-200 hover:bg-white/[0.06] text-xs font-semibold text-gray-600 hover:text-gray-900 transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-gray-500 ${loading ? 'animate-spin' : ''}`}
            strokeWidth={1.5}
          />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-sm text-gray-500 font-medium">
          Computing fleet analytics...
        </div>
      ) : (
        <>
          {/* ── 4 Uniform KPI Cards ──────────────────────────────────────── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 h-full flex flex-col justify-between space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="font-medium">Total Trips</span>
                <Activity className="w-4 h-4 text-teal-400" strokeWidth={1.5} />
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-gray-900">
                {summary.totalTrips ?? 0}
              </div>
              <div className="text-xs text-gray-500 font-mono tabular-nums">
                {summary.completedTrips ?? 0} completed · {summary.activeTrips ?? 0} active
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 h-full flex flex-col justify-between space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="font-medium">On-Time Rate</span>
                <ShieldCheck className="w-4 h-4 text-emerald-400" strokeWidth={1.5} />
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-400">
                {summary.onTimeRatePercent ?? 100}%
              </div>
              <div className="text-xs text-gray-500">Within +5 min of schedule</div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 h-full flex flex-col justify-between space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="font-medium">Safety Alerts</span>
                <AlertTriangle className="w-4 h-4 text-amber-400" strokeWidth={1.5} />
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-gray-900">
                {summary.totalAlerts ?? 0}
              </div>
              <div className="text-xs text-gray-500 font-mono tabular-nums">
                {summary.unresolvedAlerts ?? 0} unresolved
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 h-full flex flex-col justify-between space-y-3 shadow-sm">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span className="font-medium">Critical Incidents</span>
                <Clock className="w-4 h-4 text-teal-400" strokeWidth={1.5} />
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-teal-300">
                {criticalIncidentsTotal}
              </div>
              <div className="text-xs text-gray-500 font-mono tabular-nums">
                {summary.overspeedCount ?? 0} overspeed · {summary.deviationCount ?? 0} deviation
              </div>
            </div>
          </div>

          {/* ── Primary Row: Wide Route Delay Chart (2/3) + Breakdown List (1/3) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div>
                <h3 className="text-gray-900 ">
                  Average Delay per Route (min)
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Delay beyond each route&apos;s estimated scheduled duration
                </p>
              </div>
              {avgDelayPerRoute.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-xs text-gray-500">
                  No route delay data recorded yet
                </div>
              ) : (
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={avgDelayPerRoute}
                      margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="delayBarWash" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#2563eb" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="routeName"
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                        unit="m"
                      />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Bar
                        dataKey="avgDelayMinutes"
                        name="Avg delay (min)"
                        fill="url(#delayBarWash)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Narrower 1/3 Safety Alerts Breakdown list */}
            <div className="lg:col-span-1 bg-white border border-gray-200 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-sm">
              <div>
                <h3 className="text-gray-900 ">
                  Safety Alerts Breakdown
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Recorded telemetry events by safety category
                </p>
              </div>

              {alertBreakdown.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-gray-500 py-8">
                  No alerts recorded yet
                </div>
              ) : (
                <div className="flex-1 space-y-3">
                  {alertBreakdown.map((item) => {
                    const barColor = ALERT_TYPE_COLORS[item.key] || 'bg-slate-500'
                    return (
                      <div key={item.key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="capitalize text-gray-600">{item.label}</span>
                          <span className="font-mono tabular-nums text-white font-medium">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-50 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.max(8, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
                <span>Total recorded</span>
                <span className="font-mono tabular-nums text-white font-semibold">
                  {summary.totalAlerts ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* ── Secondary Row: Driver Overspeed & Daily Trips ──────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div>
                <h3 className="text-gray-900 ">
                  Overspeed Incidents per Driver
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Total overspeed alerts recorded per driver
                </p>
              </div>
              {overspeedPerDriver.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-gray-500">
                  No driver overspeed data recorded yet
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overspeedPerDriver}
                      margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="driverName"
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Bar
                        dataKey="incidents"
                        name="Overspeed incidents"
                        fill="#f43f5e"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-sm">
              <div>
                <h3 className="text-gray-900 ">Trips per Day</h3>
                <p className="text-xs text-gray-500 mt-0.5">Daily trip activity across fleet</p>
              </div>
              {tripsPerDay.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-gray-500">
                  No trips recorded yet
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={tripsPerDay}
                      margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="tripsTealWash" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="date"
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                      />
                      <YAxis
                        stroke="#64748b"
                        tick={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fill: '#94a3b8' }}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
                      <Area
                        type="monotone"
                        dataKey="trips"
                        name="Total trips"
                        stroke="#3b82f6"
                        fill="url(#tripsTealWash)"
                        strokeWidth={2.5}
                      />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        name="Completed"
                        stroke="#10b981"
                        fill="transparent"
                        strokeWidth={1.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default AnalyticsPanel
