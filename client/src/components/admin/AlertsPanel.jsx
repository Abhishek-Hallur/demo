import React, { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Bell,
  CheckCircle2,
  ExternalLink,
  Gauge,
  GitBranch,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Users,
  Megaphone,
  Trash2,
  X,
  Send,
  Loader2,
} from 'lucide-react'
import {
  ALERT_SEVERITY_STYLES,
  formatDateTime,
  normalizeId,
} from '../../utils/trackingHelpers'

const TYPE_FILTERS = [
  { id: 'all', label: 'All types' },
  { id: 'overspeed', label: 'Overspeed' },
  { id: 'deviation', label: 'Deviation' },
  { id: 'geofence', label: 'Geofence' },
  { id: 'sos', label: 'SOS / Notice' },
  { id: 'missed_child', label: 'Missed child' },
]

const STATUS_FILTERS = [
  { id: 'unresolved', label: 'Unresolved' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'all', label: 'All' },
]

const getAlertTypeIcon = (type) => {
  switch (type) {
    case 'overspeed':
      return Gauge
    case 'deviation':
      return GitBranch
    case 'geofence':
      return MapPin
    case 'sos':
      return ShieldAlert
    case 'missed_child':
      return Users
    default:
      return Bell
  }
}

/**
 * AlertsPanel — Safety Alert Center, Broadcast Announcements & Overspeed Controls.
 */
const AlertsPanel = ({
  alerts = [],
  buses = [],
  overspeedLimit = 40,
  onUpdateOverspeedLimit,
  onResolveAlert,
  onRefreshAlerts,
}) => {
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('unresolved')
  const [limitInput, setLimitInput] = useState(String(overspeedLimit))
  const [savingLimit, setSavingLimit] = useState(false)
  const [resolvingId, setResolvingId] = useState(null)

  // Broadcast Announcement Modal State
  const [showBroadcastModal, setShowBroadcastModal] = useState(false)
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [broadcastSeverity, setBroadcastSeverity] = useState('medium')
  const [broadcastTarget, setBroadcastTarget] = useState('all')
  const [sendingBroadcast, setSendingBroadcast] = useState(false)

  useEffect(() => {
    setLimitInput(String(overspeedLimit))
  }, [overspeedLimit])

  const busNumberMap = useMemo(() => {
    const map = {}
    buses.forEach((b) => {
      map[normalizeId(b)] = b.busNumber
    })
    return map
  }, [buses])

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      if (typeFilter !== 'all' && alert.type !== typeFilter) return false
      if (statusFilter === 'unresolved' && alert.isResolved) return false
      if (statusFilter === 'resolved' && !alert.isResolved) return false
      return true
    })
  }, [alerts, typeFilter, statusFilter])

  const handleSaveLimit = async (e) => {
    e.preventDefault()
    if (savingLimit) return
    const parsed = Number(limitInput)
    if (!Number.isFinite(parsed) || parsed < 10 || parsed > 150) {
      toast.error('Overspeed limit must be between 10 and 150 km/h')
      return
    }
    try {
      setSavingLimit(true)
      await onUpdateOverspeedLimit(parsed)
    } finally {
      setSavingLimit(false)
    }
  }

  const handleResolve = async (alertId) => {
    if (resolvingId) return
    try {
      setResolvingId(alertId)
      await onResolveAlert(alertId)
    } finally {
      setResolvingId(null)
    }
  }

  const handleDeleteAlert = async (alertId) => {
    try {
      await axios.delete(`/api/admin/alerts/${alertId}`)
      toast.success('Alert deleted')
      if (onRefreshAlerts) onRefreshAlerts()
    } catch (err) {
      toast.error('Failed to delete alert')
    }
  }

  const handleSendBroadcast = async (e) => {
    e.preventDefault()
    if (!broadcastMessage.trim()) {
      toast.error('Please enter an announcement message')
      return
    }

    try {
      setSendingBroadcast(true)
      const res = await axios.post('/api/admin/alerts/broadcast', {
        message: broadcastMessage.trim(),
        severity: broadcastSeverity,
        targetRole: broadcastTarget,
      })

      if (res.data?.success) {
        toast.success('Operational announcement broadcasted successfully')
        setBroadcastMessage('')
        setShowBroadcastModal(false)
        if (onRefreshAlerts) onRefreshAlerts()
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send broadcast alert')
    } finally {
      setSendingBroadcast(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* ── Top Bar: Speed Threshold & Broadcast Announcement ───────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Speed Config */}
        <form
          onSubmit={handleSaveLimit}
          className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <label className="text-gray-900 tracking-tight">
                Speed Limit Monitoring Threshold
              </label>
              <p className="text-xs text-gray-500 mt-0.5">
                Current threshold:{' '}
                <span className="font-mono tabular-nums text-teal-400 font-bold">
                  {overspeedLimit} km/h
                </span>{' '}
                — triggers automatic safety dispatch alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <input
              id="overspeed-limit-input"
              type="number"
              min={10}
              max={150}
              required
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-24 h-11 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl px-3.5 text-sm font-mono text-gray-900"
            />
            <span className="text-xs text-gray-500 font-mono">km/h</span>
            <button
              type="submit"
              disabled={savingLimit}
              className="h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition-all shadow-subtle flex items-center gap-1.5"
            >
              {savingLimit ? 'Saving...' : 'Update'}
            </button>
          </div>
        </form>

        {/* Broadcast Trigger Button */}
        <div className="bg-white border border-gray-200 rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-0.5">
            <h4 className="text-gray-900 tracking-tight">Broadcast Notice</h4>
            <p className="text-xs text-gray-500">Push to parents or drivers</p>
          </div>
          <button
            type="button"
            onClick={() => setShowBroadcastModal(true)}
            className="h-11 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs sm:text-sm transition-all flex items-center gap-2 shadow-subtle"
          >
            <Megaphone className="w-4 h-4" />
            <span>Broadcast</span>
          </button>
        </div>
      </div>

      {/* ── Filter Controls ──────────────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map((sf) => (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition-all ${
                  statusFilter === sf.id
                    ? 'bg-teal-600 text-white border-teal-500 shadow-subtle'
                    : 'bg-gray-50 text-gray-500 border-gray-200 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefreshAlerts}
            className="h-9 flex items-center gap-2 px-3.5 rounded-xl text-xs font-medium bg-gray-50 border border-gray-200 hover:border-gray-300 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Alerts</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
          {TYPE_FILTERS.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTypeFilter(tf.id)}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-all ${
                typeFilter === tf.id
                  ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30 font-semibold'
                  : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Alerts Feed ──────────────────────────────────────────────────── */}
      {filteredAlerts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto opacity-80" />
          <h3 className="text-gray-900 ">No matching alerts</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            {statusFilter === 'unresolved'
              ? 'All transport and safety alerts for this filter are resolved.'
              : 'No alerts recorded for the selected filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => {
            const alertId = normalizeId(alert)
            const Icon = getAlertTypeIcon(alert.type)
            const severityStyle =
              ALERT_SEVERITY_STYLES[alert.severity] || ALERT_SEVERITY_STYLES.medium
            const busNumber =
              alert.busNumber ||
              alert.busId?.busNumber ||
              busNumberMap[normalizeId(alert.busId)] ||
              'BUS-101'
            const hasCoords =
              typeof alert.lat === 'number' && typeof alert.lng === 'number'

            return (
              <div
                key={alertId}
                className={`bg-white border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-all shadow-sm ${
                  alert.isResolved
                    ? 'border-gray-100 opacity-75'
                    : alert.severity === 'critical' || alert.severity === 'high'
                    ? 'border-red-500/40 bg-red-950/10'
                    : 'border-gray-200'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className={`p-2.5 rounded-xl border shrink-0 ${severityStyle}`}>
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border ${severityStyle}`}
                      >
                        {alert.severity}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium capitalize bg-gray-50 text-gray-600 border border-gray-200">
                        {String(alert.type || 'alert').replace('_', ' ')}
                      </span>
                      <span className="text-xs font-mono font-bold text-teal-400">
                        {busNumber}
                      </span>
                      {alert.isResolved && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          Resolved
                        </span>
                      )}
                    </div>

                    <p className="text-gray-900 break-words font-medium leading-relaxed">{alert.message}</p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 font-mono tabular-nums">
                      <span>{formatDateTime(alert.createdAt)}</span>
                      {hasCoords && (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${alert.lat}&mlon=${alert.lng}#map=16/${alert.lat}/${alert.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-400 hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{alert.lat.toFixed(4)}, {alert.lng.toFixed(4)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2.5 justify-end">
                  {!alert.isResolved && (
                    <button
                      type="button"
                      onClick={() => handleResolve(alertId)}
                      disabled={resolvingId === alertId}
                      className="h-9 flex items-center gap-1.5 px-3.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 text-xs font-semibold transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{resolvingId === alertId ? 'Resolving...' : 'Mark Resolved'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteAlert(alertId)}
                    className="p-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                    title="Delete alert"
                    aria-label="Delete alert"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Broadcast Announcement Modal ─────────────────────────────────── */}
      {showBroadcastModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm"
        >
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-7 shadow-2xl space-y-5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-gray-900 tracking-tight">Broadcast Notice</h3>
                  <p className="text-xs text-gray-500">Push instantaneous safety announcement</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBroadcastModal(false)}
                className="text-gray-500 hover:text-gray-900 p-2 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendBroadcast} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                  Target Audience
                </label>
                <select
                  value={broadcastTarget}
                  onChange={(e) => setBroadcastTarget(e.target.value)}
                  className="w-full h-11 bg-gray-50 border border-gray-200 rounded-xl px-3.5 text-xs sm:text-sm text-gray-900 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="all">All Users (Parents + Drivers + Admins)</option>
                  <option value="parents">Parents Only</option>
                  <option value="drivers">Drivers Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                  Severity Level
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {['low', 'medium', 'high'].map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setBroadcastSeverity(sev)}
                      className={`h-9 rounded-xl text-xs font-semibold capitalize border transition-all ${
                        broadcastSeverity === sev
                          ? 'bg-amber-600 text-white border-amber-500 shadow-subtle'
                          : 'bg-gray-50 text-gray-500 border-gray-200 hover:text-gray-900'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                  Announcement Message *
                </label>
                <textarea
                  required
                  rows={3}
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="e.g. Due to heavy weather, Bus 101 will depart 15 minutes delayed from school."
                  className="w-full bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl p-3.5 text-xs sm:text-sm text-gray-900 placeholder-gray-400 transition-all leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  disabled={sendingBroadcast}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-gray-500 hover:text-gray-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingBroadcast}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-subtle hover:shadow-sm transition-all"
                >
                  {sendingBroadcast ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Broadcasting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Announcement</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AlertsPanel
