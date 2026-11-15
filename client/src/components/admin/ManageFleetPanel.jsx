import React, { useState, useMemo } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'
import {
  Bus as BusIcon,
  Edit3,
  GraduationCap,
  MapPin,
  Plus,
  QrCode,
  Route as RouteIcon,
  Trash2,
  UserCheck,
  Users,
  X,
  Search,
  Check,
  Phone,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  Download,
} from 'lucide-react'
import { normalizeId } from '../../utils/trackingHelpers'
import QrModal from './QrModal'

const INPUT_CLASS =
  'w-full h-11 bg-gray-50 border border-gray-200 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 rounded-xl px-3.5 text-sm text-gray-900 placeholder-gray-400 transition-all'
const LABEL_CLASS = 'block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wider'

const ENTITY_TABS = [
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'parents', label: 'Parents', icon: Users },
  { id: 'drivers', label: 'Drivers', icon: UserCheck },
  { id: 'buses', label: 'Buses', icon: BusIcon },
  { id: 'routes', label: 'Routes', icon: RouteIcon },
  { id: 'stops', label: 'Stops', icon: MapPin },
]

/**
 * ManageFleetPanel — Complete CRUD management console for SafeRide.
 * Supports Searchable and Filterable Tables, Add, Edit, View, and Delete workflows
 * across Students, Parents, Drivers, Buses, Routes, and Stops.
 */
const ManageFleetPanel = ({
  buses = [],
  drivers = [],
  routes = [],
  stops = [],
  students = [],
  parents = [],
  onRefreshAll = async () => {},
}) => {
  const [subTab, setSubTab] = useState('students')
  const [searchQuery, setSearchQuery] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteConfirmItem, setDeleteConfirmItem] = useState(null)
  const [qrModalData, setQrModalData] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState('create') // 'create' | 'edit'
  const [editingId, setEditingId] = useState(null)

  // ── Forms State ──
  const [busForm, setBusForm] = useState({
    busNumber: '',
    plateNumber: '',
    capacity: 35,
    driverId: '',
    routeId: '',
  })

  const [driverForm, setDriverForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  })

  const [stopForm, setStopForm] = useState({
    name: '',
    lat: '',
    lng: '',
    sequence: '',
    estimatedArrivalTime: '',
  })

  const [routeForm, setRouteForm] = useState({
    name: '',
    stops: [],
    totalDistanceKm: '',
    estimatedDurationMin: '',
  })

  const [studentForm, setStudentForm] = useState({
    name: '',
    rollNumber: '',
    grade: '',
    parentId: '',
    busId: '',
    stopId: '',
  })

  const [parentForm, setParentForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  })

  // Open Add Modal
  const handleOpenAdd = () => {
    setModalMode('create')
    setEditingId(null)
    if (subTab === 'buses') {
      setBusForm({ busNumber: '', plateNumber: '', capacity: 35, driverId: '', routeId: '' })
    } else if (subTab === 'drivers') {
      setDriverForm({ name: '', email: '', password: '', phone: '' })
    } else if (subTab === 'parents') {
      setParentForm({ name: '', email: '', password: '', phone: '' })
    } else if (subTab === 'stops') {
      setStopForm({ name: '', lat: '12.9250', lng: '77.5938', sequence: String(stops.length + 1), estimatedArrivalTime: '07:30' })
    } else if (subTab === 'routes') {
      setRouteForm({ name: '', stops: [], totalDistanceKm: '10', estimatedDurationMin: '30' })
    } else if (subTab === 'students') {
      setStudentForm({
        name: '',
        rollNumber: `SR2026-0${students.length + 1}`,
        grade: '4A',
        parentId: parents[0]?._id || '',
        busId: buses[0]?._id || '',
        stopId: stops[0]?._id || '',
      })
    }
    setModalOpen(true)
  }

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setModalMode('edit')
    setEditingId(item._id)

    if (subTab === 'buses') {
      setBusForm({
        busNumber: item.busNumber || '',
        plateNumber: item.plateNumber || '',
        capacity: item.capacity || 35,
        driverId: normalizeId(item.driverId),
        routeId: normalizeId(item.routeId),
      })
    } else if (subTab === 'drivers') {
      setDriverForm({
        name: item.name || '',
        email: item.email || '',
        password: '',
        phone: item.phone || '',
      })
    } else if (subTab === 'parents') {
      setParentForm({
        name: item.name || '',
        email: item.email || '',
        password: '',
        phone: item.phone || '',
      })
    } else if (subTab === 'stops') {
      setStopForm({
        name: item.name || '',
        lat: String(item.lat || ''),
        lng: String(item.lng || ''),
        sequence: String(item.sequence || ''),
        estimatedArrivalTime: item.estimatedArrivalTime || '',
      })
    } else if (subTab === 'routes') {
      setRouteForm({
        name: item.name || '',
        stops: Array.isArray(item.stops) ? item.stops.map((s) => normalizeId(s)) : [],
        totalDistanceKm: String(item.totalDistanceKm || ''),
        estimatedDurationMin: String(item.estimatedDurationMin || ''),
      })
    } else if (subTab === 'students') {
      setStudentForm({
        name: item.name || '',
        rollNumber: item.rollNumber || '',
        grade: item.grade || '',
        parentId: normalizeId(item.parentId),
        busId: normalizeId(item.busId),
        stopId: normalizeId(item.stopId),
      })
    }
    setModalOpen(true)
  }

  // Submit Handler for Current Subtab
  const handleSubmitModal = async (e) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)

    try {
      if (subTab === 'buses') {
        const payload = {
          busNumber: busForm.busNumber.trim(),
          plateNumber: busForm.plateNumber.trim(),
          capacity: Number(busForm.capacity),
          driverId: busForm.driverId || null,
          routeId: busForm.routeId || null,
        }
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/buses/${editingId}`, payload)
          toast.success('Bus details updated')
        } else {
          await axios.post('/api/admin/buses', payload)
          toast.success('New bus added to fleet')
        }
      } else if (subTab === 'drivers') {
        const payload = {
          name: driverForm.name.trim(),
          email: driverForm.email.trim(),
          phone: driverForm.phone.trim() || null,
        }
        if (driverForm.password) payload.password = driverForm.password
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/drivers/${editingId}`, payload)
          toast.success('Driver profile updated')
        } else {
          if (!driverForm.password) {
            toast.error('Password is required for new accounts')
            setSubmitting(false)
            return
          }
          await axios.post('/api/admin/drivers', payload)
          toast.success('Driver account created')
        }
      } else if (subTab === 'parents') {
        const payload = {
          name: parentForm.name.trim(),
          email: parentForm.email.trim(),
          phone: parentForm.phone.trim() || null,
        }
        if (parentForm.password) payload.password = parentForm.password
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/parents/${editingId}`, payload)
          toast.success('Parent account updated')
        } else {
          if (!parentForm.password) {
            toast.error('Password is required for new accounts')
            setSubmitting(false)
            return
          }
          await axios.post('/api/admin/parents', payload)
          toast.success('Parent account created')
        }
      } else if (subTab === 'stops') {
        const payload = {
          name: stopForm.name.trim(),
          lat: Number(stopForm.lat),
          lng: Number(stopForm.lng),
          sequence: Number(stopForm.sequence),
          estimatedArrivalTime: stopForm.estimatedArrivalTime.trim() || null,
        }
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/stops/${editingId}`, payload)
          toast.success('Stop updated')
        } else {
          await axios.post('/api/admin/stops', payload)
          toast.success('Stop created')
        }
      } else if (subTab === 'routes') {
        const payload = {
          name: routeForm.name.trim(),
          stops: routeForm.stops,
          totalDistanceKm: Number(routeForm.totalDistanceKm || 0),
          estimatedDurationMin: Number(routeForm.estimatedDurationMin || 0),
        }
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/routes/${editingId}`, payload)
          toast.success('Route updated')
        } else {
          await axios.post('/api/admin/routes', payload)
          toast.success('Route created')
        }
      } else if (subTab === 'students') {
        const payload = {
          name: studentForm.name.trim(),
          rollNumber: studentForm.rollNumber.trim(),
          grade: studentForm.grade.trim() || null,
          parentId: studentForm.parentId || null,
          busId: studentForm.busId || null,
          stopId: studentForm.stopId || null,
        }
        if (modalMode === 'edit') {
          await axios.put(`/api/admin/students/${editingId}`, payload)
          toast.success('Student details updated')
        } else {
          await axios.post('/api/admin/students', payload)
          toast.success('Student enrolled with generated QR pass')
        }
      }

      setModalOpen(false)
      await onRefreshAll()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed')
    } finally {
      setSubmitting(false)
    }
  }

  // Delete Action Execution
  const handleConfirmDelete = async () => {
    if (!deleteConfirmItem || deletingId) return
    const id = deleteConfirmItem.id
    const type = deleteConfirmItem.type
    setDeletingId(id)

    try {
      await axios.delete(`/api/admin/${type}/${id}`)
      toast.success(`${deleteConfirmItem.name || 'Item'} deleted successfully`)
      setDeleteConfirmItem(null)
      await onRefreshAll()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete operation failed')
    } finally {
      setDeletingId(null)
    }
  }

  // QR Modal View
  const handleViewQr = async (student) => {
    try {
      const res = await axios.get(`/api/admin/students/${normalizeId(student)}/qr`)
      const payload = res.data?.data ?? res.data
      setQrModalData({
        ...payload,
        grade: student.grade,
        busNumber: student.busId?.busNumber,
        stopName: student.stopId?.name,
      })
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not load student QR code')
    }
  }

  // Filter items by search query
  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (subTab === 'students') {
      return students.filter(
        (s) =>
          !q ||
          s.name?.toLowerCase().includes(q) ||
          s.rollNumber?.toLowerCase().includes(q) ||
          s.grade?.toLowerCase().includes(q)
      )
    }
    if (subTab === 'parents') {
      return parents.filter(
        (p) => !q || p.name?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q) || p.phone?.includes(q)
      )
    }
    if (subTab === 'drivers') {
      return drivers.filter(
        (d) => !q || d.name?.toLowerCase().includes(q) || d.email?.toLowerCase().includes(q) || d.phone?.includes(q)
      )
    }
    if (subTab === 'buses') {
      return buses.filter(
        (b) => !q || b.busNumber?.toLowerCase().includes(q) || b.plateNumber?.toLowerCase().includes(q)
      )
    }
    if (subTab === 'routes') {
      return routes.filter((r) => !q || r.name?.toLowerCase().includes(q))
    }
    if (subTab === 'stops') {
      return stops.filter((st) => !q || st.name?.toLowerCase().includes(q))
    }
    return []
  }, [subTab, searchQuery, students, parents, drivers, buses, routes, stops])

  const handleExportEntityCsv = () => {
    if (!filteredItems.length) {
      toast.info(`No ${subTab} records to export`)
      return
    }

    let headers = []
    let rows = []

    if (subTab === 'students') {
      headers = ['Name', 'Roll Number', 'Grade', 'Parent Name', 'Parent Phone', 'Bus', 'Stop']
      rows = filteredItems.map((s) => [
        `"${(s.name || '').replace(/"/g, '""')}"`,
        `"${(s.rollNumber || '').replace(/"/g, '""')}"`,
        `"${(s.grade || '').replace(/"/g, '""')}"`,
        `"${(s.parentId?.name || '').replace(/"/g, '""')}"`,
        `"${(s.parentId?.phone || '').replace(/"/g, '""')}"`,
        `"${(s.busId?.busNumber || '').replace(/"/g, '""')}"`,
        `"${(s.stopId?.name || '').replace(/"/g, '""')}"`,
      ])
    } else if (subTab === 'parents') {
      headers = ['Name', 'Email', 'Phone', 'Status']
      rows = filteredItems.map((p) => [
        `"${(p.name || '').replace(/"/g, '""')}"`,
        `"${(p.email || '').replace(/"/g, '""')}"`,
        `"${(p.phone || '').replace(/"/g, '""')}"`,
        `"${p.isActive !== false ? 'Active' : 'Inactive'}"`,
      ])
    } else if (subTab === 'drivers') {
      headers = ['Name', 'Email', 'Phone', 'Status']
      rows = filteredItems.map((d) => [
        `"${(d.name || '').replace(/"/g, '""')}"`,
        `"${(d.email || '').replace(/"/g, '""')}"`,
        `"${(d.phone || '').replace(/"/g, '""')}"`,
        `"${d.isActive !== false ? 'Active' : 'Inactive'}"`,
      ])
    } else if (subTab === 'buses') {
      headers = ['Bus Number', 'Plate Number', 'Capacity', 'Driver', 'Route', 'Trip Status', 'Status']
      rows = filteredItems.map((b) => [
        `"${(b.busNumber || '').replace(/"/g, '""')}"`,
        `"${(b.plateNumber || '').replace(/"/g, '""')}"`,
        `"${b.capacity || 0}"`,
        `"${(b.driverId?.name || 'Unassigned').replace(/"/g, '""')}"`,
        `"${(b.routeId?.name || 'Unassigned').replace(/"/g, '""')}"`,
        `"${b.tripStatus || 'idle'}"`,
        `"${b.isActive !== false ? 'Active' : 'Inactive'}"`,
      ])
    } else if (subTab === 'routes') {
      headers = ['Route Name', 'Stops Count', 'Distance (km)', 'Est Duration (min)']
      rows = filteredItems.map((r) => [
        `"${(r.name || '').replace(/"/g, '""')}"`,
        `"${Array.isArray(r.stops) ? r.stops.length : 0}"`,
        `"${r.totalDistanceKm || 0}"`,
        `"${r.estimatedDurationMin || 0}"`,
      ])
    } else if (subTab === 'stops') {
      headers = ['Sequence', 'Stop Name', 'Latitude', 'Longitude', 'Est Arrival']
      rows = filteredItems.map((st) => [
        `"${st.sequence || ''}"`,
        `"${(st.name || '').replace(/"/g, '""')}"`,
        `"${st.lat || ''}"`,
        `"${st.lng || ''}"`,
        `"${st.estimatedArrivalTime || ''}"`,
      ])
    }

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `SafeRide-${subTab}-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success(`${subTab} directory exported to CSV`)
  }

  return (
    <div className="space-y-6">
      {/* Entity Switcher Sub-tabs */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-thin">
        {ENTITY_TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = subTab === tab.id
          let count = 0
          if (tab.id === 'students') count = students.length
          if (tab.id === 'parents') count = parents.length
          if (tab.id === 'drivers') count = drivers.length
          if (tab.id === 'buses') count = buses.length
          if (tab.id === 'routes') count = routes.length
          if (tab.id === 'stops') count = stops.length

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id)
                setSearchQuery('')
              }}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all shrink-0 min-h-[44px] ${
                isActive
                  ? 'bg-teal-600 text-white border-teal-500 shadow-subtle'
                  : 'bg-white text-gray-500 border-gray-200 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span className="font-mono text-[11px] opacity-80 px-2 py-0.5 rounded-full bg-black/25">
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Action Header: Search + Export + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white border border-gray-200 p-5 rounded-2xl shadow-sm">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${subTab} by name, identifier, or keyword...`}
            className="w-full h-11 pl-10 pr-10 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 font-medium transition-all"
          />
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-3.5 text-gray-500 hover:text-gray-900 text-xs font-semibold"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportEntityCsv}
            className="flex items-center gap-2 px-4 h-11 rounded-xl bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-gray-700 text-xs sm:text-sm font-medium transition-colors justify-center"
            title={`Export ${subTab} roster to CSV`}
          >
            <Download className="w-4 h-4 text-teal-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-5 h-11 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle hover:shadow-sm justify-center active:scale-[0.99]"
          >
            <Plus className="w-4 h-4" />
            <span>Add {subTab.slice(0, -1)}</span>
          </button>
        </div>
      </div>

      {/* Main Table View */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
        {filteredItems.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <p className="text-gray-900 ">No {subTab} match your criteria</p>
            <p className="text-xs text-gray-500">
              {searchQuery ? 'Try clearing your search query or verify your spelling.' : `No ${subTab} currently registered in directory.`}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-slate-muted uppercase font-semibold tracking-wider border-b border-gray-200">
                {subTab === 'students' && (
                  <tr>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4">Assigned Bus</th>
                    <th className="py-3 px-4">Assigned Stop</th>
                    <th className="py-3 px-4">Parent</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
                {subTab === 'parents' && (
                  <tr>
                    <th className="py-3 px-4">Parent Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
                {subTab === 'drivers' && (
                  <tr>
                    <th className="py-3 px-4">Driver Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
                {subTab === 'buses' && (
                  <tr>
                    <th className="py-3 px-4">Bus Identifier</th>
                    <th className="py-3 px-4">Plate Number</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Assigned Driver</th>
                    <th className="py-3 px-4">Assigned Route</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
                {subTab === 'routes' && (
                  <tr>
                    <th className="py-3 px-4">Route Name</th>
                    <th className="py-3 px-4">Stops Count</th>
                    <th className="py-3 px-4">Distance (km)</th>
                    <th className="py-3 px-4">Est. Duration</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
                {subTab === 'stops' && (
                  <tr>
                    <th className="py-3 px-4">Stop Name</th>
                    <th className="py-3 px-4">Sequence</th>
                    <th className="py-3 px-4">Coordinates</th>
                    <th className="py-3 px-4">Scheduled Arrival</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredItems.map((item) => (
                  <tr key={item._id} className="hover:bg-gray-50/80 transition-colors">
                    {subTab === 'students' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-gray-900">{item.name}</td>
                        <td className="py-3 px-4 font-mono text-teal-300 font-semibold">{item.rollNumber}</td>
                        <td className="py-3 px-4 text-gray-600">{item.grade || '—'}</td>
                        <td className="py-3 px-4 text-gray-800 font-medium">{item.busId?.busNumber || 'Unassigned'}</td>
                        <td className="py-3 px-4 text-amber-300 font-medium">{item.stopId?.name || 'Unassigned'}</td>
                        <td className="py-3 px-4 text-gray-600">{item.parentId?.name || 'Unassigned'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleViewQr(item)}
                              className="p-2 rounded-xl bg-teal-500/15 text-teal-300 hover:bg-teal-600 hover:text-gray-900 transition-all shadow-subtle"
                              title="View & Print QR ID Pass"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit student"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.name, type: 'students' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete student"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {subTab === 'parents' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-gray-900">{item.name}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.email}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.phone || '—'}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Active
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit parent"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.name, type: 'parents' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete parent"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {subTab === 'drivers' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-gray-900">{item.name}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.email}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.phone || '—'}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Authorized
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit driver"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.name, type: 'drivers' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete driver"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {subTab === 'buses' && (
                      <>
                        <td className="py-3 px-4 font-bold font-mono text-teal-300">{item.busNumber}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.plateNumber}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.capacity} seats</td>
                        <td className="py-3 px-4 text-gray-800 font-medium">{item.driverId?.name || 'Unassigned'}</td>
                        <td className="py-3 px-4 text-gray-600">{item.routeId?.name || 'Unassigned'}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                            item.tripStatus === 'on_trip'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                              : 'bg-gray-50 text-gray-500 border-gray-200'
                          }`}>
                            {item.tripStatus === 'on_trip' ? 'Live on Route' : 'Stationary'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit bus"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.busNumber, type: 'buses' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete bus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {subTab === 'routes' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-gray-900">{item.name}</td>
                        <td className="py-3 px-4 font-mono text-teal-300 font-semibold">{item.stops?.length || 0} stops</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.totalDistanceKm || 0} km</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.estimatedDurationMin || 0} min</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit route"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.name, type: 'routes' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete route"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}

                    {subTab === 'stops' && (
                      <>
                        <td className="py-3 px-4 font-semibold text-gray-900">{item.name}</td>
                        <td className="py-3 px-4 font-mono text-teal-300 font-semibold">#{item.sequence}</td>
                        <td className="py-3 px-4 font-mono text-gray-500">{item.lat?.toFixed(4)}, {item.lng?.toFixed(4)}</td>
                        <td className="py-3 px-4 font-mono text-gray-600">{item.estimatedArrivalTime || 'Not set'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                              title="Edit stop"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmItem({ id: item._id, name: item.name, type: 'stops' })}
                              className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
                              title="Delete stop"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── CREATE / EDIT MODAL ────────────────────────────────────────── */}
      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white border border-gray-200 rounded-3xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-7 py-5 border-b border-gray-200 bg-gray-50">
              <h3 className="text-gray-900 tracking-tight">
                {modalMode === 'edit' ? `Edit ${subTab.slice(0, -1)}` : `Add New ${subTab.slice(0, -1)}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-gray-500 hover:text-gray-900 p-2 rounded-xl hover:bg-white/[0.06] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="p-7 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Form fields for Students */}
              {subTab === 'students' && (
                <>
                  <div>
                    <label className={LABEL_CLASS}>Full Student Name</label>
                    <input
                      type="text"
                      required
                      value={studentForm.name}
                      onChange={(e) => setStudentForm((p) => ({ ...p, name: e.target.value }))}
                      className={INPUT_CLASS}
                      placeholder="e.g. Aarav Nair"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Roll Number / ID</label>
                      <input
                        type="text"
                        required
                        value={studentForm.rollNumber}
                        onChange={(e) => setStudentForm((p) => ({ ...p, rollNumber: e.target.value }))}
                        className={INPUT_CLASS}
                        placeholder="SR2026-001"
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Grade / Section</label>
                      <input
                        type="text"
                        value={studentForm.grade}
                        onChange={(e) => setStudentForm((p) => ({ ...p, grade: e.target.value }))}
                        className={INPUT_CLASS}
                        placeholder="4A"
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Parent</label>
                    <select
                      value={studentForm.parentId}
                      onChange={(e) => setStudentForm((p) => ({ ...p, parentId: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      <option value="">Unassigned</option>
                      {parents.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.name} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Assigned Bus</label>
                      <select
                        value={studentForm.busId}
                        onChange={(e) => setStudentForm((p) => ({ ...p, busId: e.target.value }))}
                        className={INPUT_CLASS}
                      >
                        <option value="">Unassigned</option>
                        {buses.map((b) => (
                          <option key={b._id} value={b._id}>
                            {b.busNumber} ({b.plateNumber})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Assigned Pickup Stop</label>
                      <select
                        value={studentForm.stopId}
                        onChange={(e) => setStudentForm((p) => ({ ...p, stopId: e.target.value }))}
                        className={INPUT_CLASS}
                      >
                        <option value="">Unassigned</option>
                        {stops.map((s) => (
                          <option key={s._id} value={s._id}>
                            #{s.sequence} {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Form fields for Parents / Drivers */}
              {(subTab === 'parents' || subTab === 'drivers') && (
                <>
                  <div>
                    <label className={LABEL_CLASS}>Full Name</label>
                    <input
                      type="text"
                      required
                      value={subTab === 'parents' ? parentForm.name : driverForm.name}
                      onChange={(e) =>
                        subTab === 'parents'
                          ? setParentForm((p) => ({ ...p, name: e.target.value }))
                          : setDriverForm((p) => ({ ...p, name: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Email Address</label>
                    <input
                      type="email"
                      required
                      value={subTab === 'parents' ? parentForm.email : driverForm.email}
                      onChange={(e) =>
                        subTab === 'parents'
                          ? setParentForm((p) => ({ ...p, email: e.target.value }))
                          : setDriverForm((p) => ({ ...p, email: e.target.value }))
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Phone Number</label>
                    <input
                      type="tel"
                      value={subTab === 'parents' ? parentForm.phone : driverForm.phone}
                      onChange={(e) =>
                        subTab === 'parents'
                          ? setParentForm((p) => ({ ...p, phone: e.target.value }))
                          : setDriverForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      className={INPUT_CLASS}
                      placeholder="+91 98450 00000"
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>
                      {modalMode === 'edit' ? 'New Password (leave blank to keep current)' : 'Account Password'}
                    </label>
                    <input
                      type="password"
                      value={subTab === 'parents' ? parentForm.password : driverForm.password}
                      onChange={(e) =>
                        subTab === 'parents'
                          ? setParentForm((p) => ({ ...p, password: e.target.value }))
                          : setDriverForm((p) => ({ ...p, password: e.target.value }))
                      }
                      className={INPUT_CLASS}
                      placeholder="Minimum 6 characters"
                    />
                  </div>
                </>
              )}

              {/* Form fields for Buses */}
              {subTab === 'buses' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Bus Identifier</label>
                      <input
                        type="text"
                        required
                        value={busForm.busNumber}
                        onChange={(e) => setBusForm((p) => ({ ...p, busNumber: e.target.value }))}
                        className={INPUT_CLASS}
                        placeholder="BUS-101"
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>License Plate</label>
                      <input
                        type="text"
                        required
                        value={busForm.plateNumber}
                        onChange={(e) => setBusForm((p) => ({ ...p, plateNumber: e.target.value }))}
                        className={INPUT_CLASS}
                        placeholder="KA-01-SR-101"
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Seating Capacity</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={120}
                      value={busForm.capacity}
                      onChange={(e) => setBusForm((p) => ({ ...p, capacity: e.target.value }))}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Driver</label>
                    <select
                      value={busForm.driverId}
                      onChange={(e) => setBusForm((p) => ({ ...p, driverId: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      <option value="">Unassigned</option>
                      {drivers.map((d) => (
                        <option key={d._id} value={d._id}>
                          {d.name} ({d.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Route</label>
                    <select
                      value={busForm.routeId}
                      onChange={(e) => setBusForm((p) => ({ ...p, routeId: e.target.value }))}
                      className={INPUT_CLASS}
                    >
                      <option value="">Unassigned</option>
                      {routes.map((r) => (
                        <option key={r._id} value={r._id}>
                          {r.name} ({r.stops?.length || 0} stops)
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Form fields for Routes */}
              {subTab === 'routes' && (
                <>
                  <div>
                    <label className={LABEL_CLASS}>Route Name</label>
                    <input
                      type="text"
                      required
                      value={routeForm.name}
                      onChange={(e) => setRouteForm((p) => ({ ...p, name: e.target.value }))}
                      className={INPUT_CLASS}
                      placeholder="e.g. South-Central Loop"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Distance (km)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={routeForm.totalDistanceKm}
                        onChange={(e) => setRouteForm((p) => ({ ...p, totalDistanceKm: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Duration (min)</label>
                      <input
                        type="number"
                        value={routeForm.estimatedDurationMin}
                        onChange={(e) => setRouteForm((p) => ({ ...p, estimatedDurationMin: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Select Ordered Stops</label>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 border border-gray-200 p-3 rounded-lg bg-gray-50">
                      {stops.map((s) => {
                        const checked = routeForm.stops.includes(s._id)
                        return (
                          <label className="text-gray-900 ">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setRouteForm((p) => ({
                                  ...p,
                                  stops: checked ? p.stops.filter((id) => id !== s._id) : [...p.stops, s._id],
                                }))
                              }}
                              className="rounded border-white/20 bg-white text-teal-primary focus:ring-teal-primary"
                            />
                            <span>
                              #{s.sequence} {s.name}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* Form fields for Stops */}
              {subTab === 'stops' && (
                <>
                  <div>
                    <label className={LABEL_CLASS}>Stop Name</label>
                    <input
                      type="text"
                      required
                      value={stopForm.name}
                      onChange={(e) => setStopForm((p) => ({ ...p, name: e.target.value }))}
                      className={INPUT_CLASS}
                      placeholder="e.g. Jayanagar 4th Block"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Latitude (-90 to 90)</label>
                      <input
                        type="number"
                        step="0.0001"
                        required
                        value={stopForm.lat}
                        onChange={(e) => setStopForm((p) => ({ ...p, lat: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Longitude (-180 to 180)</label>
                      <input
                        type="number"
                        step="0.0001"
                        required
                        value={stopForm.lng}
                        onChange={(e) => setStopForm((p) => ({ ...p, lng: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={LABEL_CLASS}>Sequence Order</label>
                      <input
                        type="number"
                        required
                        value={stopForm.sequence}
                        onChange={(e) => setStopForm((p) => ({ ...p, sequence: e.target.value }))}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Scheduled Arrival (HH:MM)</label>
                      <input
                        type="text"
                        value={stopForm.estimatedArrivalTime}
                        onChange={(e) => setStopForm((p) => ({ ...p, estimatedArrivalTime: e.target.value }))}
                        className={INPUT_CLASS}
                        placeholder="07:30"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle hover:shadow-sm disabled:opacity-50 active:scale-[0.99]"
                >
                  {submitting ? 'Saving...' : modalMode === 'edit' ? 'Save Changes' : 'Create Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DELETE CONFIRMATION DIALOG ─────────────────────────────────── */}
      {deleteConfirmItem && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-7 space-y-4 shadow-2xl">
            <h3 className="text-gray-900 tracking-tight">Confirm Record Deletion</h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed font-normal">
              Are you sure you want to permanently delete <strong className="text-gray-900 font-semibold">{deleteConfirmItem.name}</strong> from SafeRide?
              This action cannot be undone and will update related associations.
            </p>
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId !== null}
                onClick={handleConfirmDelete}
                className="h-11 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-semibold transition-all shadow-subtle hover:shadow-sm disabled:opacity-50 active:scale-[0.99]"
              >
                {deletingId ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Printable QR ID Card Modal */}
      {qrModalData && (
        <QrModal qrData={qrModalData} onClose={() => setQrModalData(null)} />
      )}
    </div>
  )
}

export default ManageFleetPanel
