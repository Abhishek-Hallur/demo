import React, { useState, useEffect, useMemo, useCallback } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  FileText,
  Download,
  Printer,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bus,
  Users,
  ShieldAlert,
  Calendar,
  RefreshCw,
} from 'lucide-react'
import { formatDateTime, formatTime, normalizeId } from '../../utils/trackingHelpers'

/**
 * Helper to download raw CSV string as a file in the browser.
 */
function downloadCsv(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Helper to print an HTML report via hidden iframe to bypass popup blockers.
 */
function printHtmlReport(title, htmlContent) {
  let iframe = document.getElementById('saferide-report-print-iframe')
  if (!iframe) {
    iframe = document.createElement('iframe')
    iframe.id = 'saferide-report-print-iframe'
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    iframe.style.visibility = 'hidden'
    document.body.appendChild(iframe)
  }

  const doc = iframe.contentWindow.document
  doc.open()
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 24px; color: #07090e; }
          .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
          .header h1 { margin: 0 0 4px; font-size: 20px; color: #07090e; }
          .header p { margin: 0; font-size: 12px; color: #64748b; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 12px; }
          th { background: #f1f5f9; text-align: left; padding: 8px; border: 1px solid #cbd5e1; font-weight: 600; }
          td { padding: 6px 8px; border: 1px solid #e2e8f0; }
          .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
          @media print { body { margin: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>SafeRide Transportation System — ${title}</h1>
          <p>Generated: ${new Date().toLocaleString()} | Official Administrative Operational Audit</p>
        </div>
        ${htmlContent}
        <div class="footer">
          SafeRide Student Transit Management Console · Confidential Administrative Record
        </div>
      </body>
    </html>
  `)
  doc.close()
  setTimeout(() => {
    iframe.contentWindow.focus()
    iframe.contentWindow.print()
  }, 250)
}

/**
 * ReportsPanel — Operational Transportation Audits and Formal Reports.
 * Provides Attendance Rosters, Safety Incidents Log, and Trip Operations Summary
 * with filterable tables, CSV exports, and printable audit sheets.
 */
export default function ReportsPanel() {
  const [reportType, setReportType] = useState('attendance') // 'attendance' | 'safety' | 'trips'
  const [loading, setLoading] = useState(false)

  // Datasets
  const [attendanceData, setAttendanceData] = useState({ summary: {}, students: [] })
  const [alerts, setAlerts] = useState([])
  const [trips, setTrips] = useState([])

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')

  const fetchReportData = useCallback(async () => {
    setLoading(true)
    try {
      const [attRes, alertsRes, tripsRes] = await Promise.all([
        axios.get('/api/admin/attendance').catch(() => ({ data: { data: { summary: {}, students: [] } } })),
        axios.get('/api/admin/alerts').catch(() => ({ data: { data: [] } })),
        axios.get('/api/admin/trips').catch(() => ({ data: { data: [] } })),
      ])

      setAttendanceData(attRes.data?.data || { summary: {}, students: [] })
      setAlerts(Array.isArray(alertsRes.data?.data) ? alertsRes.data.data : alertsRes.data || [])
      setTrips(Array.isArray(tripsRes.data?.data) ? tripsRes.data.data : tripsRes.data || [])
    } catch (err) {
      toast.error('Failed to load operational report data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchReportData()
  }, [fetchReportData])

  // Filtered Students for Attendance Report
  const filteredStudents = useMemo(() => {
    const list = attendanceData.students || []
    return list.filter((s) => {
      if (statusFilter !== 'all' && s.boardingStatus !== statusFilter) return false
      const q = search.toLowerCase().trim()
      if (!q) return true
      return (
        s.name?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q) ||
        s.grade?.toLowerCase().includes(q) ||
        s.busId?.busNumber?.toLowerCase().includes(q) ||
        s.stopId?.name?.toLowerCase().includes(q) ||
        s.parentId?.name?.toLowerCase().includes(q)
      )
    })
  }, [attendanceData.students, search, statusFilter])

  // Filtered Alerts for Safety Report
  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false
      if (statusFilter === 'unresolved' && a.isResolved) return false
      if (statusFilter === 'resolved' && !a.isResolved) return false
      const q = search.toLowerCase().trim()
      if (!q) return true
      return (
        a.type?.toLowerCase().includes(q) ||
        a.message?.toLowerCase().includes(q) ||
        a.busId?.busNumber?.toLowerCase().includes(q)
      )
    })
  }, [alerts, search, severityFilter, statusFilter])

  // Filtered Trips for Operations Report
  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      const q = search.toLowerCase().trim()
      if (!q) return true
      return (
        t.busId?.busNumber?.toLowerCase().includes(q) ||
        t.driverId?.name?.toLowerCase().includes(q) ||
        t.routeId?.name?.toLowerCase().includes(q) ||
        t.status?.toLowerCase().includes(q)
      )
    })
  }, [trips, search])

  // Export Attendance CSV
  const handleExportAttendanceCsv = () => {
    const headers = [
      'Student Name',
      'Roll Number',
      'Grade',
      'Assigned Bus',
      'Assigned Stop',
      'Boarding Status',
      'Boarded At',
      'Deboarded At',
      'Parent Name',
      'Parent Phone',
    ]

    const rows = filteredStudents.map((s) => [
      `"${s.name || ''}"`,
      `"${s.rollNumber || ''}"`,
      `"${s.grade || ''}"`,
      `"${s.busId?.busNumber || 'Unassigned'}"`,
      `"${s.stopId?.name || 'Unassigned'}"`,
      `"${s.boardingStatus || 'waiting'}"`,
      `"${s.boardedAt ? new Date(s.boardedAt).toLocaleTimeString() : '—'}"`,
      `"${s.deboaredAt ? new Date(s.deboaredAt).toLocaleTimeString() : '—'}"`,
      `"${s.parentId?.name || '—'}"`,
      `"${s.parentId?.phone || '—'}"`,
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const dateStr = new Date().toISOString().slice(0, 10)
    downloadCsv(`SafeRide-Attendance-Report-${dateStr}.csv`, csvContent)
    toast.success('Attendance report downloaded as CSV')
  }

  // Print Attendance Report
  const handlePrintAttendance = () => {
    const tableRows = filteredStudents
      .map(
        (s) => `
        <tr>
          <td><strong>${s.name}</strong></td>
          <td>${s.rollNumber || '—'}</td>
          <td>${s.grade || '—'}</td>
          <td>${s.busId?.busNumber || '—'}</td>
          <td>${s.stopId?.name || '—'}</td>
          <td>${s.boardingStatus || 'waiting'}</td>
          <td>${s.boardedAt ? new Date(s.boardedAt).toLocaleTimeString() : '—'}</td>
          <td>${s.deboaredAt ? new Date(s.deboaredAt).toLocaleTimeString() : '—'}</td>
          <td>${s.parentId?.name || '—'} (${s.parentId?.phone || '—'})</td>
        </tr>
      `
      )
      .join('')

    const html = `
      <div>
        <p><strong>Total Students:</strong> ${filteredStudents.length} | <strong>Boarded:</strong> ${
      filteredStudents.filter((s) => s.boardingStatus === 'boarded').length
    } | <strong>Deboarded:</strong> ${
      filteredStudents.filter((s) => s.boardingStatus === 'deboarded').length
    } | <strong>Waiting:</strong> ${
      filteredStudents.filter((s) => s.boardingStatus === 'waiting' || !s.boardingStatus).length
    }</p>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Roll No</th>
              <th>Grade</th>
              <th>Bus</th>
              <th>Stop</th>
              <th>Status</th>
              <th>Boarded</th>
              <th>Deboarded</th>
              <th>Parent Contact</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="9">No student records match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `
    printHtmlReport('Student Transit & Attendance Audit Report', html)
  }

  // Export Safety CSV
  const handleExportSafetyCsv = () => {
    const headers = ['Type', 'Severity', 'Bus', 'Message', 'Coordinates', 'Time', 'Status']
    const rows = filteredAlerts.map((a) => [
      `"${a.type || 'alert'}"`,
      `"${a.severity || 'low'}"`,
      `"${a.busId?.busNumber || '—'}"`,
      `"${(a.message || '').replace(/"/g, '""')}"`,
      `"${typeof a.lat === 'number' ? `${a.lat.toFixed(4)}, ${a.lng.toFixed(4)}` : '—'}"`,
      `"${a.createdAt ? new Date(a.createdAt).toLocaleString() : '—'}"`,
      `"${a.isResolved ? 'Resolved' : 'Unresolved'}"`,
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const dateStr = new Date().toISOString().slice(0, 10)
    downloadCsv(`SafeRide-Safety-Incidents-${dateStr}.csv`, csvContent)
    toast.success('Safety incidents report downloaded as CSV')
  }

  // Print Safety Report
  const handlePrintSafety = () => {
    const tableRows = filteredAlerts
      .map(
        (a) => `
        <tr>
          <td><strong>${a.type}</strong></td>
          <td>${a.severity}</td>
          <td>${a.busId?.busNumber || '—'}</td>
          <td>${a.message || '—'}</td>
          <td>${typeof a.lat === 'number' ? `${a.lat.toFixed(4)}, ${a.lng.toFixed(4)}` : '—'}</td>
          <td>${a.createdAt ? new Date(a.createdAt).toLocaleString() : '—'}</td>
          <td>${a.isResolved ? 'Resolved' : 'Active'}</td>
        </tr>
      `
      )
      .join('')

    const html = `
      <div>
        <p><strong>Total Incidents:</strong> ${filteredAlerts.length} | <strong>Unresolved:</strong> ${
      filteredAlerts.filter((a) => !a.isResolved).length
    }</p>
        <table>
          <thead>
            <tr>
              <th>Type</th>
              <th>Severity</th>
              <th>Bus</th>
              <th>Message</th>
              <th>GPS Coordinates</th>
              <th>Occurred At</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="7">No safety incidents match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `
    printHtmlReport('Fleet Safety & Incident Audit Report', html)
  }

  // Export Trips CSV
  const handleExportTripsCsv = () => {
    const headers = ['Trip ID', 'Bus', 'Driver', 'Route', 'Start Time', 'End Time', 'Status', 'Missed Students']
    const rows = filteredTrips.map((t) => [
      `"${normalizeId(t)}"`,
      `"${t.busId?.busNumber || '—'}"`,
      `"${t.driverId?.name || '—'}"`,
      `"${t.routeId?.name || '—'}"`,
      `"${t.startTime ? new Date(t.startTime).toLocaleString() : '—'}"`,
      `"${t.endTime ? new Date(t.endTime).toLocaleString() : '—'}"`,
      `"${t.status || 'completed'}"`,
      `"${Array.isArray(t.studentsNotDeboarded) ? t.studentsNotDeboarded.length : 0}"`,
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const dateStr = new Date().toISOString().slice(0, 10)
    downloadCsv(`SafeRide-Trip-Operations-${dateStr}.csv`, csvContent)
    toast.success('Trip operations report downloaded as CSV')
  }

  // Print Trips Report
  const handlePrintTrips = () => {
    const tableRows = filteredTrips
      .map(
        (t) => `
        <tr>
          <td>${t.busId?.busNumber || '—'}</td>
          <td>${t.driverId?.name || '—'}</td>
          <td>${t.routeId?.name || '—'}</td>
          <td>${t.startTime ? new Date(t.startTime).toLocaleTimeString() : '—'}</td>
          <td>${t.endTime ? new Date(t.endTime).toLocaleTimeString() : 'In Progress'}</td>
          <td>${t.status || 'completed'}</td>
          <td>${Array.isArray(t.studentsNotDeboarded) ? t.studentsNotDeboarded.length : 0}</td>
        </tr>
      `
      )
      .join('')

    const html = `
      <div>
        <p><strong>Total Trips Recorded:</strong> ${filteredTrips.length}</p>
        <table>
          <thead>
            <tr>
              <th>Bus</th>
              <th>Driver</th>
              <th>Route</th>
              <th>Start Time</th>
              <th>End Time</th>
              <th>Status</th>
              <th>Missed Child Check</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows || '<tr><td colspan="7">No trip logs match filter.</td></tr>'}
          </tbody>
        </table>
      </div>
    `
    printHtmlReport('Fleet Trip Operations Summary Report', html)
  }

  return (
    <div className="space-y-6">
      {/* ── Report Type Switcher & Action Bar ─────────────────────────────── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-gray-900 flex items-center gap-2.5 tracking-tight">
            <FileText className="w-5 h-5 text-teal-400" />
            <span>Operational Reports & Official Audits</span>
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Export structured CSV data files or print formal administrative compliance rosters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Subtabs */}
          <div className="flex items-center bg-gray-50 p-1 rounded-xl border border-gray-200">
            <button
              type="button"
              onClick={() => {
                setReportType('attendance')
                setSearch('')
                setStatusFilter('all')
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                reportType === 'attendance'
                  ? 'bg-teal-600 text-white shadow-subtle'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Attendance Roster
            </button>
            <button
              type="button"
              onClick={() => {
                setReportType('safety')
                setSearch('')
                setStatusFilter('all')
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                reportType === 'safety'
                  ? 'bg-teal-600 text-white shadow-subtle'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Safety Audit Log
            </button>
            <button
              type="button"
              onClick={() => {
                setReportType('trips')
                setSearch('')
                setStatusFilter('all')
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                reportType === 'trips'
                  ? 'bg-teal-600 text-white shadow-subtle'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Trip Operations
            </button>
          </div>

          {/* Export / Print Buttons */}
          {reportType === 'attendance' && (
            <>
              <button
                type="button"
                onClick={handleExportAttendanceCsv}
                className="h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
                title="Export filtered records to CSV"
              >
                <Download className="w-4 h-4 text-teal-400" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handlePrintAttendance}
                className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]"
                title="Print official report"
              >
                <Printer className="w-4 h-4" />
                <span>Print Roster</span>
              </button>
            </>
          )}

          {reportType === 'safety' && (
            <>
              <button
                type="button"
                onClick={handleExportSafetyCsv}
                className="h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-teal-400" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handlePrintSafety}
                className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]"
              >
                <Printer className="w-4 h-4" />
                <span>Print Incident Log</span>
              </button>
            </>
          )}

          {reportType === 'trips' && (
            <>
              <button
                type="button"
                onClick={handleExportTripsCsv}
                className="h-10 px-4 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-teal-400" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handlePrintTrips}
                className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle flex items-center gap-2 active:scale-[0.99]"
              >
                <Printer className="w-4 h-4" />
                <span>Print Summary</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={fetchReportData}
            disabled={loading}
            className="h-10 w-10 flex items-center justify-center text-gray-500 hover:text-gray-900 rounded-xl bg-gray-50 border border-gray-200 hover:bg-white/[0.06] transition-colors"
            title="Refresh records"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── Search & Filter Bar ─────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              reportType === 'attendance'
                ? 'Search student name, roll number, bus...'
                : reportType === 'safety'
                ? 'Search incident type, message, bus...'
                : 'Search bus, driver, route...'
            }
            className="w-full h-11 pl-10 pr-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 placeholder-gray-400 font-medium transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {reportType === 'attendance' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium"
            >
              <option value="all">All Boarding States</option>
              <option value="waiting">Waiting at stop</option>
              <option value="boarded">Boarded on bus</option>
              <option value="deboarded">Safely deboarded</option>
            </select>
          )}

          {reportType === 'safety' && (
            <>
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-11 px-3.5 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl text-xs sm:text-sm text-gray-900 font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="unresolved">Unresolved</option>
                <option value="resolved">Resolved</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* ── REPORT TABLE 1: Attendance Roster ─────────────────────────────── */}
      {reportType === 'attendance' && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs">
                <tr>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Roll & Grade</th>
                  <th className="py-3.5 px-4">Bus & Stop</th>
                  <th className="py-3.5 px-4">Boarding Status</th>
                  <th className="py-3.5 px-4">Boarded</th>
                  <th className="py-3.5 px-4">Deboarded</th>
                  <th className="py-3.5 px-4">Parent Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-900">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500 text-xs sm:text-sm">
                      No student attendance records match the specified filters.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st) => {
                    const status = st.boardingStatus || 'waiting'
                    return (
                      <tr key={st._id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-bold">{st.name}</td>
                        <td className="py-3.5 px-4 font-mono text-gray-600">
                          {st.rollNumber} {st.grade && `· Grade ${st.grade}`}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-teal-300 font-mono">{st.busId?.busNumber || '—'}</div>
                          <div className="text-[11px] text-gray-500">{st.stopId?.name || '—'}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              status === 'boarded'
                                ? 'bg-teal-500/20 text-teal-300 border-teal-500/30'
                                : status === 'deboarded'
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {status === 'boarded'
                              ? 'Boarded'
                              : status === 'deboarded'
                              ? 'Deboarded'
                              : 'Waiting'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-gray-600">
                          {st.boardedAt ? new Date(st.boardedAt).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-gray-600">
                          {(st.deboardedAt || st.deboaredAt) ? new Date(st.deboardedAt || st.deboaredAt).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-gray-700">{st.parentId?.name || '—'}</div>
                          <div className="text-[11px] text-gray-500 font-mono">{st.parentId?.phone || '—'}</div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── REPORT TABLE 2: Safety Audit Log ──────────────────────────────── */}
      {reportType === 'safety' && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs">
                <tr>
                  <th className="py-3.5 px-4">Incident Type</th>
                  <th className="py-3.5 px-4">Severity</th>
                  <th className="py-3.5 px-4">Bus</th>
                  <th className="py-3.5 px-4">Incident Details</th>
                  <th className="py-3.5 px-4">GPS Location</th>
                  <th className="py-3.5 px-4">Occurred At</th>
                  <th className="py-3.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-900">
                {filteredAlerts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500 text-xs sm:text-sm">
                      No safety incidents match the specified filters.
                    </td>
                  </tr>
                ) : (
                  filteredAlerts.map((al) => (
                    <tr key={al._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold capitalize">
                        {al.type?.replace('_', ' ')}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${
                            al.severity === 'critical'
                              ? 'bg-red-500/20 text-red-300 border-red-500/30'
                              : al.severity === 'high'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              : 'bg-teal-500/20 text-teal-300 border-teal-500/30'
                          }`}
                        >
                          {al.severity}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-teal-300">{al.busId?.busNumber || '—'}</td>
                      <td className="py-3.5 px-4 max-w-sm text-gray-700 leading-relaxed">{al.message}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-gray-500">
                        {typeof al.lat === 'number' && typeof al.lng === 'number'
                          ? `${al.lat.toFixed(4)}, ${al.lng.toFixed(4)}`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-gray-500">
                        {al.createdAt ? formatDateTime(al.createdAt) : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            al.isResolved
                              ? 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
                              : 'text-amber-400 bg-amber-500/15 border-amber-500/30'
                          }`}
                        >
                          {al.isResolved ? 'Resolved' : 'Active'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── REPORT TABLE 3: Trip Operations ───────────────────────────────── */}
      {reportType === 'trips' && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase text-xs">
                <tr>
                  <th className="py-3.5 px-4">Bus</th>
                  <th className="py-3.5 px-4">Driver</th>
                  <th className="py-3.5 px-4">Assigned Route</th>
                  <th className="py-3.5 px-4">Start Time</th>
                  <th className="py-3.5 px-4">End Time</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Missed Students</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-900">
                {filteredTrips.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-gray-500 text-xs sm:text-sm">
                      No trip operational records found.
                    </td>
                  </tr>
                ) : (
                  filteredTrips.map((tr) => (
                    <tr key={tr._id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-teal-300">
                        {tr.busId?.busNumber || '—'}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-gray-700">{tr.driverId?.name || '—'}</td>
                      <td className="py-3.5 px-4 text-gray-600">{tr.routeId?.name || '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-500">{tr.startTime ? formatDateTime(tr.startTime) : '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-500">
                        {tr.endTime ? formatDateTime(tr.endTime) : <span className="text-teal-400 font-semibold">In Progress</span>}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            tr.status === 'completed'
                              ? 'text-gray-600 bg-white/[0.05] border-gray-200'
                              : 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
                          }`}
                        >
                          {tr.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {Array.isArray(tr.studentsNotDeboarded) && tr.studentsNotDeboarded.length > 0 ? (
                          <span className="text-red-400 font-bold">
                            {tr.studentsNotDeboarded.length} Alert!
                          </span>
                        ) : (
                          <span className="text-emerald-400">0 (Verified Empty)</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
