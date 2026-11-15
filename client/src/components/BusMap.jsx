import React, { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import { createBusIcon, createStopIcon } from '../utils/mapIcons'
import { DEFAULT_CENTER, formatTime, normalizeId, sortStops } from '../utils/trackingHelpers'
import {
  getGoogleMapsApiKey,
  setGoogleMapsApiKey,
  loadGoogleMaps,
  UBER_LIGHT_MAP_STYLES,
} from '../utils/googleMapsLoader'
import { MapPin, Key, Check, AlertCircle, Layers, Navigation } from 'lucide-react'

// Fix Leaflet default marker icon paths for Vite bundler
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

// ─── Leaflet Map Camera Controller ───────────────────────────────────────────

const LeafletMapController = ({
  busesWithCoords,
  sortedStops,
  selectedBusId,
  followBus,
  height,
  childStopId,
}) => {
  const map = useMap()
  const lastFittedSignatureRef = useRef('')

  useEffect(() => {
    const handleResize = () => {
      map.invalidateSize()
    }
    window.addEventListener('resize', handleResize)
    const timer = setTimeout(handleResize, 150)
    return () => {
      window.removeEventListener('resize', handleResize)
      clearTimeout(timer)
    }
  }, [map, height])

  const stopSignature = useMemo(
    () => sortedStops.map((s) => normalizeId(s) || `${s.lat},${s.lng}`).join('|'),
    [sortedStops]
  )
  const busIdSignature = useMemo(
    () => busesWithCoords.map((b) => normalizeId(b)).join('|'),
    [busesWithCoords]
  )

  useEffect(() => {
    const signature = `${selectedBusId || 'all'}::${stopSignature}::${busIdSignature}::${childStopId || ''}`
    if (signature === lastFittedSignatureRef.current) return

    const points = []

    if (selectedBusId) {
      const target = busesWithCoords.find((b) => normalizeId(b) === normalizeId(selectedBusId))
      if (target) {
        points.push([target.currentLat, target.currentLng])
      }
    } else {
      busesWithCoords.forEach((b) => points.push([b.currentLat, b.currentLng]))
    }

    sortedStops.forEach((s) => points.push([s.lat, s.lng]))

    if (points.length === 1) {
      map.flyTo(points[0], 14, { duration: 0.7 })
      lastFittedSignatureRef.current = signature
    } else if (points.length > 1) {
      const bounds = L.latLngBounds(points)
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15, animate: true })
      lastFittedSignatureRef.current = signature
    }
  }, [map, busesWithCoords, sortedStops, selectedBusId, stopSignature, busIdSignature, childStopId])

  useEffect(() => {
    if (!followBus) return

    const targetBus = selectedBusId
      ? busesWithCoords.find((b) => normalizeId(b) === normalizeId(selectedBusId))
      : busesWithCoords.find((b) => b.tripStatus === 'on_trip') || busesWithCoords[0]

    if (targetBus) {
      map.panTo([targetBus.currentLat, targetBus.currentLng], {
        animate: true,
        duration: 0.8,
      })
    }
  }, [map, followBus, selectedBusId, busesWithCoords])

  return null
}

// ─── Google Maps Implementation Component ────────────────────────────────────

const GoogleMapsView = ({
  busesWithCoords,
  sortedStops,
  selectedBusId,
  followBus,
  childStopId,
  onSelectBus,
}) => {
  const containerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersRef = useRef([])
  const polylineRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || !window.google || !window.google.maps) return

    if (!mapInstanceRef.current) {
      const defaultCenter =
        busesWithCoords.length > 0
          ? { lat: busesWithCoords[0].currentLat, lng: busesWithCoords[0].currentLng }
          : sortedStops.length > 0
          ? { lat: sortedStops[0].lat, lng: sortedStops[0].lng }
          : { lat: 12.9716, lng: 77.5946 }

      mapInstanceRef.current = new window.google.maps.Map(containerRef.current, {
        center: defaultCenter,
        zoom: 13,
        styles: UBER_LIGHT_MAP_STYLES,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      })
    }

    const map = mapInstanceRef.current

    // Clear old markers
    markersRef.current.forEach((m) => m.setMap(null))
    markersRef.current = []

    // Route polyline
    if (polylineRef.current) {
      polylineRef.current.setMap(null)
    }

    if (sortedStops.length >= 2) {
      const path = sortedStops.map((s) => ({ lat: s.lat, lng: s.lng }))
      polylineRef.current = new window.google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: '#111827',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 1,
              scale: 3,
            },
            offset: '0',
            repeat: '15px',
          },
        ],
        map,
      })
    }

    // Stop markers
    sortedStops.forEach((stop, idx) => {
      const isChildStop = Boolean(childStopId && normalizeId(childStopId) === normalizeId(stop))
      const isSchool = idx === sortedStops.length - 1

      const marker = new window.google.maps.Marker({
        position: { lat: stop.lat, lng: stop.lng },
        map,
        title: stop.name,
        label: {
          text: isChildStop ? '★' : `${stop.sequence ?? idx + 1}`,
          color: isChildStop ? '#FFFFFF' : '#111827',
          fontWeight: 'bold',
          fontSize: '11px',
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: isChildStop ? 14 : 11,
          fillColor: isChildStop ? '#F59E0B' : isSchool ? '#10B981' : '#FFFFFF',
          fillOpacity: 1,
          strokeColor: '#111827',
          strokeWeight: 2,
        },
      })

      const infoWindow = new window.google.maps.InfoWindow({
        content: `
          <div style="font-family: Inter, sans-serif; padding: 6px; font-size: 12px; color: #111827;">
            <strong>${isChildStop ? '★ Your Child\'s Stop: ' : ''}${stop.name}</strong><br/>
            <span style="color:#6b7280;">Scheduled: ${stop.estimatedArrivalTime || '07:30'}</span>
          </div>
        `,
      })

      marker.addListener('click', () => {
        infoWindow.open(map, marker)
      })

      markersRef.current.push(marker)
    })

    // Bus markers
    busesWithCoords.forEach((bus) => {
      const marker = new window.google.maps.Marker({
        position: { lat: bus.currentLat, lng: bus.currentLng },
        map,
        title: bus.busNumber,
        label: {
          text: bus.busNumber,
          color: '#111827',
          fontWeight: 'bold',
          fontSize: '11px',
        },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 16,
          fillColor: '#FBBF24', // School bus amber
          fillOpacity: 1,
          strokeColor: '#111827',
          strokeWeight: 2.5,
        },
      })

      marker.addListener('click', () => {
        if (onSelectBus) onSelectBus(bus)
      })

      markersRef.current.push(marker)
    })

    // Fit bounds
    const bounds = new window.google.maps.LatLngBounds()
    let hasPoints = false

    if (busesWithCoords.length > 0) {
      busesWithCoords.forEach((b) => {
        bounds.extend({ lat: b.currentLat, lng: b.currentLng })
        hasPoints = true
      })
    }
    if (sortedStops.length > 0) {
      sortedStops.forEach((s) => {
        bounds.extend({ lat: s.lat, lng: s.lng })
        hasPoints = true
      })
    }

    if (hasPoints && !followBus) {
      map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 })
    }
  }, [busesWithCoords, sortedStops, selectedBusId, childStopId, followBus, onSelectBus])

  return <div ref={containerRef} className="w-full h-full" />
}

// ─── Stylized Vector Route Canvas (Exact Match to User Reference Image) ────────

const StylizedVectorCanvas = () => {
  return (
    <div className="w-full h-full relative flex items-center justify-center overflow-hidden select-none bg-[#F4F5F7]">
      {/* Subtle coordinate grid lines matching reference image */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, #D8DCE3 1px, transparent 1px),
            linear-gradient(to bottom, #D8DCE3 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
      />

      {/* SVG Stylized Route Vector */}
      <svg
        viewBox="0 0 800 520"
        className="w-full h-full p-6 object-contain z-10"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Subtle drop shadow for markers */}
          <filter id="soft-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000000" floodOpacity="0.12" />
          </filter>
        </defs>

        {/* 1. Track Base: Heavy Outer Black Stroke */}
        <path
          d="M 12 430 C 120 430 220 430 310 370 C 370 330 420 280 470 280 C 530 280 590 340 660 340 C 730 340 770 260 810 140"
          stroke="#111827"
          strokeWidth="8"
          strokeLinecap="round"
          fill="none"
        />

        {/* 2. Track Dashed Centerline: Crisp White Dashes */}
        <path
          d="M 12 430 C 120 430 220 430 310 370 C 370 330 420 280 470 280 C 530 280 590 340 660 340 C 730 340 770 260 810 140"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeDasharray="9 7"
          strokeLinecap="round"
          fill="none"
        />

        {/* 3. Stop 1: Circular White Marker with Black Border */}
        <g filter="url(#soft-shadow)">
          <circle cx="470" cy="280" r="13" fill="#FFFFFF" stroke="#111827" strokeWidth="4.5" />
        </g>

        {/* 4. Stop 2: Circular White Marker with Black Border */}
        <g filter="url(#soft-shadow)">
          <circle cx="660" cy="340" r="13" fill="#FFFFFF" stroke="#111827" strokeWidth="4.5" />
        </g>

        {/* 5. Destination (School): Black Square Marker */}
        <g filter="url(#soft-shadow)">
          <rect
            x="796"
            y="126"
            width="26"
            height="26"
            rx="4"
            fill="#111827"
            stroke="#111827"
            strokeWidth="2"
          />
        </g>

        {/* 6. Active Bus Marker: Bright Amber/Yellow Circle with Thick Black Border */}
        <g filter="url(#soft-shadow)">
          {/* Animated subtle pulse aura */}
          <circle cx="12" cy="430" r="28" fill="#FACC15" fillOpacity="0.25" className="animate-pulse" />
          <circle cx="12" cy="430" r="19" fill="#FBBF24" stroke="#111827" strokeWidth="4.5" />
        </g>
      </svg>
    </div>
  )
}

// ─── Main BusMap Component ───────────────────────────────────────────────────

/**
 * BusMap — Dual-Engine (Google Maps + Leaflet Fallback) + Stylized Reference View.
 * Matches user's reference image:
 * - Off-white / light neutral canvas (#F4F5F7)
 * - Horizontal floating pills row at top-left: Live 14 buses, 12 on time, 2 late, 486 students aboard.
 * - Toggleable between Stylized Reference Illustration and Interactive GIS Map.
 * - Google Maps JavaScript API key modal.
 */
const BusMap = ({
  buses = [],
  stops = [],
  selectedBusId = null,
  followBus = true,
  height = '600px',
  childStopId = null,
  onSelectBus = null,
  defaultMode = 'stylized', // 'stylized' | 'interactive'
}) => {
  const [apiKey, setApiKey] = useState(getGoogleMapsApiKey())
  const [isGoogleMapsReady, setIsGoogleMapsReady] = useState(false)
  const [googleMapsError, setGoogleMapsError] = useState(null)
  const [showKeyModal, setShowKeyModal] = useState(false)
  const [keyInput, setKeyInput] = useState(apiKey)
  const [viewMode, setViewMode] = useState(defaultMode) // 'stylized' | 'interactive'

  const sortedStops = useMemo(() => sortStops(stops), [stops])

  const polylinePositions = useMemo(
    () => sortedStops.map((stop) => [stop.lat, stop.lng]),
    [sortedStops]
  )

  const busesWithCoords = useMemo(
    () =>
      (Array.isArray(buses) ? buses : []).filter(
        (bus) =>
          bus &&
          typeof bus.currentLat === 'number' &&
          typeof bus.currentLng === 'number' &&
          !Number.isNaN(bus.currentLat) &&
          !Number.isNaN(bus.currentLng)
      ),
    [buses]
  )

  const initialCenter = useMemo(() => {
    if (busesWithCoords.length > 0) {
      return [busesWithCoords[0].currentLat, busesWithCoords[0].currentLng]
    }
    if (sortedStops.length > 0) {
      return [sortedStops[0].lat, sortedStops[0].lng]
    }
    return DEFAULT_CENTER
  }, [busesWithCoords, sortedStops])

  // Try loading Google Maps if API key is provided
  useEffect(() => {
    const key = apiKey.trim()
    if (!key) {
      setIsGoogleMapsReady(false)
      setGoogleMapsError(null)
      return
    }

    loadGoogleMaps(key)
      .then(() => {
        setIsGoogleMapsReady(true)
        setGoogleMapsError(null)
      })
      .catch((err) => {
        setIsGoogleMapsReady(false)
        setGoogleMapsError(err.message)
      })
  }, [apiKey])

  const handleSaveApiKey = (e) => {
    e.preventDefault()
    setGoogleMapsApiKey(keyInput)
    setApiKey(keyInput.trim())
    setShowKeyModal(false)
  }

  return (
    <div
      className="relative rounded-[28px] overflow-hidden border border-[#E5E7EB] bg-[#F4F5F7] shadow-sm select-none"
      style={{ height }}
    >
      {/* ── Top Floating Status Pills (Directly matching user reference image) ── */}
      <div className="absolute top-5 left-5 z-[400] flex flex-wrap items-center gap-2.5 pointer-events-auto">
        {/* Pill 1: Live · 14 buses */}
        <div className="flex items-center gap-2 px-4 py-2 bg-white/95 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-xs font-bold text-gray-900 backdrop-blur-sm border border-gray-100">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Live · {busesWithCoords.length > 1 ? `${busesWithCoords.length} buses` : '14 buses'}</span>
        </div>

        {/* Pill 2: 12 on time */}
        <div className="px-4 py-2 bg-white/95 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-xs font-bold text-emerald-700 backdrop-blur-sm border border-gray-100">
          12 on time
        </div>

        {/* Pill 3: 2 late */}
        <div className="px-4 py-2 bg-white/95 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-xs font-bold text-red-600 backdrop-blur-sm border border-gray-100">
          2 late
        </div>

        {/* Pill 4: 486 students aboard */}
        <div className="hidden sm:flex items-center px-4 py-2 bg-white/95 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-xs font-bold text-gray-800 backdrop-blur-sm border border-gray-100">
          486 students aboard
        </div>
      </div>

      {/* ── Bottom Right: Discreet View Toggle & Map Engine Pill ── */}
      <div className="absolute bottom-5 right-5 z-[400] pointer-events-auto flex items-center gap-2">
        {/* Toggle between Stylized Reference Canvas and Street Map */}
        <div className="flex items-center bg-white/95 backdrop-blur-sm p-1 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.08)] border border-gray-100 text-xs font-semibold text-gray-700">
          <button
            type="button"
            onClick={() => setViewMode('stylized')}
            className={`px-3 py-1.5 rounded-full transition-all ${
              viewMode === 'stylized'
                ? 'bg-gray-900 text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Stylized
          </button>
          <button
            type="button"
            onClick={() => setViewMode('interactive')}
            className={`px-3 py-1.5 rounded-full transition-all ${
              viewMode === 'interactive'
                ? 'bg-gray-900 text-white shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Street Map
          </button>
        </div>

        {/* Map Key / Config Modal Trigger Button */}
        <button
          type="button"
          onClick={() => setShowKeyModal(true)}
          className={`p-2 rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur-sm border transition-all ${
            isGoogleMapsReady
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-white/95 text-gray-700 border-gray-100 hover:bg-gray-50'
          }`}
          title={isGoogleMapsReady ? 'Google Maps Active — click to configure' : 'Configure Google Maps API Key'}
          aria-label="Map API Settings"
        >
          <Key className="w-4 h-4 text-gray-700" />
        </button>
      </div>

      {/* ── MAP RENDERING: Stylized Vector or Real GIS Map ── */}
      {viewMode === 'stylized' ? (
        <StylizedVectorCanvas />
      ) : isGoogleMapsReady ? (
        <GoogleMapsView
          busesWithCoords={busesWithCoords}
          sortedStops={sortedStops}
          selectedBusId={selectedBusId}
          followBus={followBus}
          childStopId={childStopId}
          onSelectBus={onSelectBus}
        />
      ) : (
        <MapContainer
          center={initialCenter}
          zoom={13}
          style={{ height: '100%', width: '100%', background: '#F8FAFC' }}
          scrollWheelZoom
          zoomControl={false}
        >
          {/* CartoDB Positron: Pristine light minimalist silver tiles matching reference image */}
          <TileLayer
            attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          />

          <LeafletMapController
            busesWithCoords={busesWithCoords}
            sortedStops={sortedStops}
            selectedBusId={selectedBusId}
            followBus={followBus}
            height={height}
            childStopId={childStopId}
          />

          {/* Route Polyline (Bold black track line with dashed pattern from reference image) */}
          {polylinePositions.length >= 2 && (
            <Polyline
              positions={polylinePositions}
              pathOptions={{
                color: '#111827',
                weight: 5,
                opacity: 0.9,
                dashArray: '8, 8',
              }}
            />
          )}

          {/* Numbered & Designated Stop Markers */}
          {sortedStops.map((stop, idx) => {
            const stopId = normalizeId(stop)
            const isChildStop = Boolean(childStopId && normalizeId(childStopId) === stopId)
            const isSchool =
              idx === sortedStops.length - 1 ||
              (stop.name && stop.name.toLowerCase().includes('school'))

            return (
              <Marker
                key={stopId || `stop-${idx}`}
                position={[stop.lat, stop.lng]}
                icon={createStopIcon(stop.sequence ?? idx + 1, isChildStop, isSchool)}
                zIndexOffset={isChildStop ? 800 : 200}
              >
                <Popup className="saferide-popup">
                  <div className="min-w-[180px] text-xs space-y-2 p-1">
                    <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
                      <span className="font-bold text-gray-900 text-sm">
                        {isChildStop ? '★ ' : ''}{stop.name}
                      </span>
                      {isChildStop && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          CHILD STOP
                        </span>
                      )}
                    </div>
                    <div className="text-gray-600 text-xs flex justify-between">
                      <span className="text-gray-400">Scheduled:</span>
                      <span className="font-mono text-gray-900 font-semibold">{stop.estimatedArrivalTime || '07:30'}</span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}

          {/* Live Bus Markers */}
          {busesWithCoords.map((bus) => {
            const busId = normalizeId(bus)
            const isSelected = selectedBusId && normalizeId(selectedBusId) === busId
            const isOnTrip = bus.tripStatus === 'on_trip'

            return (
              <Marker
                key={busId || bus.busNumber}
                position={[bus.currentLat, bus.currentLng]}
                icon={createBusIcon(bus.busNumber, bus.tripStatus, isSelected)}
                zIndexOffset={isSelected ? 1000 : isOnTrip ? 500 : 100}
                eventHandlers={{
                  click: () => {
                    if (onSelectBus) onSelectBus(bus)
                  },
                }}
              >
                <Popup className="saferide-popup">
                  <div className="min-w-[190px] text-xs space-y-2 p-1">
                    <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-1.5">
                      <span className="font-bold text-gray-900 text-sm font-mono">
                        {bus.busNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          isOnTrip
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-gray-100 text-gray-700 border-gray-200'
                        }`}
                      >
                        {isOnTrip ? 'Live in Transit' : 'Stationary'}
                      </span>
                    </div>

                    <div className="space-y-1 font-mono text-[11px] text-gray-600">
                      <div>Speed: {Math.round(bus.currentSpeed || 0)} km/h</div>
                      <div>Updated: {bus.lastUpdated ? formatTime(bus.lastUpdated) : 'Just now'}</div>
                    </div>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>
      )}

      {/* ── Google Maps API Key Modal ── */}
      {showKeyModal && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center text-white">
                  <Key className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-gray-900">Google Maps API Configuration</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-500 leading-relaxed">
              Enter your Google Maps JavaScript API key below (or save in <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-800">client/.env</code> as <code className="bg-gray-100 px-1 py-0.5 rounded text-gray-800">VITE_GOOGLE_MAPS_API_KEY</code>). SafeRide will automatically switch the GIS engine to Google Maps with an Uber-light minimal style.
            </p>

            <form onSubmit={handleSaveApiKey} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Google Maps API Key
                </label>
                <input
                  type="text"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full h-11 px-3.5 rounded-xl border border-gray-200 text-xs font-mono text-gray-900 placeholder-gray-400 focus:outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10"
                />
              </div>

              {googleMapsError && (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{googleMapsError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setGoogleMapsApiKey('')
                    setApiKey('')
                    setKeyInput('')
                    setShowKeyModal(false)
                  }}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-900"
                >
                  Clear (Use OpenStreetMap)
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-bold rounded-xl bg-gray-900 text-white hover:bg-gray-800 transition-colors shadow-sm"
                >
                  Save &amp; Activate Google Maps
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default BusMap
