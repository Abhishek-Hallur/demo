import React, { useState, useEffect, useMemo, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Megaphone,
  Send,
  Loader2,
  Users,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bus,
  Search,
  Filter,
} from 'lucide-react'
import { formatDateTime, normalizeId } from '../../utils/trackingHelpers'

/**
 * NotificationsPanel — Broadcast Announcements & Parent Dispatch Center.
 * Allows school administrators to compose and broadcast official transport
 * notices directly to Parents, Drivers, or specific bus routes.
 */
export default function NotificationsPanel({ buses = [] }) {
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [broadcastSeverity, setBroadcastSeverity] = useState('medium')
  const [broadcastTarget, setBroadcastTarget] = useState('all')
  const [selectedBusId, setSelectedBusId] = useState('')
  const [sending, setSending] = useState(false)

  const [alerts, setAlerts] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [searchHistory, setSearchHistory] = useState('')

  const fetchAlertsHistory = useCallback(async () => {
    try {
      setLoadingHistory(true)
      const res = await axios.get('/api/admin/alerts')
      const list = res.data?.data ?? res.data ?? []
      setAlerts(Array.isArray(list) ? list : [])
    } catch {
      // Non-fatal
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    fetchAlertsHistory()
  }, [fetchAlertsHistory])

  // Filter broadcast alerts (type === 'sos' or custom broadcasts or notifications)
  const broadcastHistory = useMemo(() => {
    return alerts.filter((a) => {
      const q = searchHistory.toLowerCase().trim()
      if (!q) return true
      return (
        a.message?.toLowerCase().includes(q) ||
        a.type?.toLowerCase().includes(q) ||
        a.busId?.busNumber?.toLowerCase().includes(q)
      )
    })
  }, [alerts, searchHistory])

  const handleSendBroadcast = async (e) => {
    e.preventDefault()
    if (!broadcastMessage.trim()) {
      toast.error('Announcement message cannot be empty')
      return
    }

    if (sending) return
    setSending(true)

    try {
      const payload = {
        message: broadcastMessage.trim(),
        severity: broadcastSeverity,
        targetAudience: broadcastTarget,
        busId: broadcastTarget === 'bus' ? selectedBusId || null : null,
      }

      await axios.post('/api/admin/alerts/broadcast', payload)
      toast.success('Official announcement broadcast dispatched successfully!')
      setBroadcastMessage('')
      await fetchAlertsHistory()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to dispatch broadcast announcement')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* ── Broadcast Composer Card ───────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
        <div className="flex items-center gap-3.5 border-b border-gray-100 pb-4">
          <div className="w-11 h-11 rounded-2xl bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/25">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-gray-900 tracking-tight">Compose Broadcast Notice</h3>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Send immediate, verified school transit notifications to parents and drivers via in-app push and live sockets.
            </p>
          </div>
        </div>

        <form onSubmit={handleSendBroadcast} className="space-y-4 pt-2">
          {/* Target Audience & Severity Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                Target Audience
              </label>
              <select
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value)}
                className="w-full h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 transition-all font-medium"
              >
                <option value="all">Entire School Transport (All Parents & Drivers)</option>
                <option value="parents">All Parents Only</option>
                <option value="drivers">All Drivers Only</option>
                <option value="bus">Parents of Specific Bus Route</option>
              </select>
            </div>

            {broadcastTarget === 'bus' && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                  Select Bus Route
                </label>
                <select
                  value={selectedBusId}
                  onChange={(e) => setSelectedBusId(e.target.value)}
                  className="w-full h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 transition-all font-medium"
                >
                  <option value="">Select fleet bus...</option>
                  {buses.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.busNumber} ({b.plateNumber || 'Route'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider">
                Urgency & Severity Level
              </label>
              <select
                value={broadcastSeverity}
                onChange={(e) => setBroadcastSeverity(e.target.value)}
                className="w-full h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 transition-all font-medium"
              >
                <option value="low">Standard Information (Teal notification)</option>
                <option value="medium">Important Transit Update (Amber notice)</option>
                <option value="high">Urgent Advisory (High priority amber notice)</option>
                <option value="critical">Critical Emergency Notice (Immediate red alert)</option>
              </select>
            </div>
          </div>

          {/* Message Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Announcement Message</label>
              <span className="text-[11px] font-mono text-gray-500">
                {broadcastMessage.length} / 500 characters
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="e.g., Morning bus routes are running on normal schedule. Bus BUS-101 will arrive approximately 5 minutes early due to clear traffic on MG Road."
              className="w-full p-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 placeholder-gray-400 leading-relaxed transition-all"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="submit"
              disabled={sending || !broadcastMessage.trim()}
              className="h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle hover:shadow-sm disabled:opacity-50 flex items-center gap-2 active:scale-[0.99]"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Dispatch Broadcast Announcement</span>
            </button>
          </div>
        </form>
      </div>

      {/* ── Broadcast & Alert History ─────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h4 className="text-gray-900 tracking-tight">Broadcast & Incident Notifications Log</h4>
            <p className="text-xs text-gray-500 mt-0.5">Historical record of all dispatches and alerts sent across the platform</p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Filter notification log..."
              className="w-full h-11 pl-10 pr-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 placeholder-gray-400 transition-all font-medium"
            />
          </div>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {broadcastHistory.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-500 font-medium">
              No notifications or broadcasts recorded yet.
            </div>
          ) : (
            broadcastHistory.slice(0, 15).map((item) => (
              <div key={item._id} className="py-4 flex items-start justify-between gap-4 hover:bg-white/[0.02] transition-colors rounded-xl px-2">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`p-2.5 rounded-xl mt-0.5 shrink-0 ${
                      item.severity === 'critical'
                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                        : item.severity === 'high'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-teal-500/15 text-teal-400 border border-teal-500/30'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span className="capitalize">{item.type?.replace('_', ' ') || 'Notice'}</span>
                      {item.busId?.busNumber && (
                        <span className="text-[11px] font-mono text-teal-300 bg-teal-500/15 border border-teal-500/25 px-2 py-0.5 rounded-full">
                          {item.busId.busNumber}
                        </span>
                      )}
                      <span
                        className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${
                          item.severity === 'critical'
                            ? 'bg-red-500/20 text-red-300 border-red-500/30'
                            : item.severity === 'high'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : 'bg-teal-500/20 text-teal-300 border-teal-500/30'
                        }`}
                      >
                        {item.severity}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed font-medium">{item.message}</p>
                  </div>
                </div>

                <div className="text-right text-[11px] text-gray-500 font-mono shrink-0 pt-0.5">
                  {item.createdAt ? formatDateTime(item.createdAt) : '—'}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
