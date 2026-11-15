import React, { useState, useEffect, useMemo, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Users,
  Search,
  CheckCircle2,
  Clock,
  MapPin,
  Bus,
  RefreshCw,
  Filter,
  Check,
  UserCheck,
  Download,
} from 'lucide-react'
import { formatTime, normalizeId } from '../../utils/trackingHelpers'

const STATUS_BADGES = {
  waiting: {
    label: 'Waiting at stop',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  boarded: {
    label: 'Boarded on bus',
    classes: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  deboarded: {
    label: 'Safely deboarded',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
}

const AttendancePanel = () => {
  const [data, setData] = useState({ summary: { total: 0, boarded: 0, deboarded: 0, waiting: 0 }, students: [] })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const fetchAttendance = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axios.get('/api/admin/attendance')
      if (res.data?.success && res.data?.data) {
        setData(res.data.data)
      }
    } catch (err) {
      toast.error('Failed to load student attendance records')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAttendance()
  }, [fetchAttendance])

  const filteredStudents = useMemo(() => {
    return (data.students || []).filter((s) => {
      const matchesStatus = statusFilter === 'all' || s.boardingStatus === statusFilter
      const q = search.toLowerCase().trim()
      if (!q) return matchesStatus

      const matchesSearch =
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(q)) ||
        (s.grade && s.grade.toLowerCase().includes(q)) ||
        (s.busId?.busNumber && s.busId.busNumber.toLowerCase().includes(q)) ||
        (s.stopId?.name && s.stopId.name.toLowerCase().includes(q)) ||
        (s.parentId?.name && s.parentId.name.toLowerCase().includes(q))

      return matchesStatus && matchesSearch
    })
  }, [data.students, search, statusFilter])

  const handleExportCsv = useCallback(() => {
    if (!filteredStudents.length) {
      toast.info('No attendance records to export')
      return
    }

    const headers = [
      'Student Name',
      'Roll Number',
      'Grade',
      'Assigned Bus',
      'Assigned Stop',
      'Parent Name',
      'Parent Phone',
      'Status',
      'Boarded At',
      'Deboarded At',
    ]

    const rows = filteredStudents.map((st) => [
      `"${(st.name || '').replace(/"/g, '""')}"`,
      `"${(st.rollNumber || '').replace(/"/g, '""')}"`,
      `"${(st.grade || '').replace(/"/g, '""')}"`,
      `"${(st.busId?.busNumber || '').replace(/"/g, '""')}"`,
      `"${(st.stopId?.name || '').replace(/"/g, '""')}"`,
      `"${(st.parentId?.name || '').replace(/"/g, '""')}"`,
      `"${(st.parentId?.phone || '').replace(/"/g, '""')}"`,
      `"${st.boardingStatus || 'waiting'}"`,
      `"${st.boardedAt ? formatTime(st.boardedAt) : ''}"`,
      `"${(st.deboardedAt || st.deboaredAt) ? formatTime(st.deboardedAt || st.deboaredAt) : ''}"`,
    ])

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `SafeRide-Attendance-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Attendance manifest exported to CSV')
  }, [filteredStudents])

  return (
    <div className="space-y-6">
      {/* ── Metric Summary Cards ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
            <span>Enrolled Students</span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-mono tabular-nums font-bold text-gray-900 tracking-tight">
            {data.summary.total}
          </div>
          <div className="text-xs text-gray-500">Total active directory</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
            <span>Waiting at Stop</span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-mono tabular-nums font-bold text-amber-400 tracking-tight">
            {data.summary.waiting}
          </div>
          <div className="text-xs text-gray-500">Awaiting bus boarding</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
            <span>Boarded On Bus</span>
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center">
              <Bus className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-mono tabular-nums font-bold text-teal-400 tracking-tight">
            {data.summary.boarded}
          </div>
          <div className="text-xs text-gray-500">Transit in progress</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
            <span>Safely Deboarded</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-mono tabular-nums font-bold text-emerald-400 tracking-tight">
            {data.summary.deboarded}
          </div>
          <div className="text-xs text-gray-500">Arrived at destination</div>
        </div>
      </div>

      {/* ── Table & Search Controls ─────────────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-gray-900 tracking-tight">
                Student Attendance Manifest
              </h2>
              <span className="text-xs font-mono text-gray-500">
                ({filteredStudents.length} of {data.summary.total} enrolled students)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll, bus..."
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm text-gray-900 placeholder-gray-400 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all font-medium"
              />
            </div>

            {/* Filter pills */}
            <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-xl border border-gray-200">
              {['all', 'waiting', 'boarded', 'deboarded'].map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                    statusFilter === status
                      ? 'bg-teal-600 text-white shadow-subtle'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="h-11 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
              title="Export filtered attendance manifest to CSV"
            >
              <Download className="w-4 h-4 text-teal-400" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={fetchAttendance}
              disabled={loading}
              className="h-11 px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-medium text-gray-500 hover:text-gray-900 hover:bg-white/[0.05] transition-colors flex items-center gap-1.5"
              title="Refresh attendance data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* ── Table ──────────────────────────────────────────────────────── */}
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500 border-b border-gray-100">
              <tr>
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Roll / Grade</th>
                <th className="py-3.5 px-4">Assigned Bus & Stop</th>
                <th className="py-3.5 px-4">Guardian Contact</th>
                <th className="py-3.5 px-4">Boarding Status</th>
                <th className="py-3.5 px-4 text-right">Timestamps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] bg-gray-50/30">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500 text-xs sm:text-sm">
                    No student records match the active search or filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const badge = STATUS_BADGES[st.boardingStatus] || STATUS_BADGES.waiting
                  return (
                    <tr key={st._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-4 px-4 font-semibold text-white">
                        {st.name}
                      </td>
                      <td className="py-4 px-4 text-xs font-mono text-gray-600">
                        <div>{st.rollNumber}</div>
                        <div className="text-[11px] text-gray-400 font-sans">{st.grade || 'Grade N/A'}</div>
                      </td>
                      <td className="py-4 px-4 text-xs">
                        <div className="font-semibold text-teal-300 font-mono">
                          {st.busId?.busNumber || 'Unassigned'}
                        </div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate max-w-[150px]">{st.stopId?.name || 'Stop N/A'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs">
                        <div className="text-white font-medium">{st.parentId?.name || 'N/A'}</div>
                        <div className="text-[11px] font-mono text-gray-500">{st.parentId?.phone || ''}</div>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${badge.classes}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right text-xs font-mono text-gray-500 tabular-nums">
                        {st.boardingStatus === 'boarded' && st.boardedAt && (
                          <span className="text-teal-300">In transit · {formatTime(st.boardedAt)}</span>
                        )}
                        {st.boardingStatus === 'deboarded' && (st.deboardedAt || st.deboaredAt) && (
                          <span className="text-emerald-400">Deboarded · {formatTime(st.deboardedAt || st.deboaredAt)}</span>
                        )}
                        {st.boardingStatus === 'waiting' && (
                          <span className="text-gray-400">Awaiting arrival</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default AttendancePanel
