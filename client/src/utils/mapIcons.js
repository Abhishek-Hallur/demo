import L from 'leaflet'
import { escapeHtml } from './trackingHelpers'

const BUS_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`

/**
 * Uber/Rapido-inspired school bus marker.
 * Vibrant yellow badge with crisp black border and typography, matching the reference image.
 */
export const createBusIcon = (
  busNumber,
  tripStatus = 'on_trip',
  isSelected = false,
  accentColor = '#F59E0B',
  accentBorder = '#111827'
) => {
  const isOnTrip = tripStatus === 'on_trip'
  const label = escapeHtml(busNumber || 'BUS')

  // Reference image style: yellow background, black border & text
  const bg = '#FBBF24' // Warm School Bus Yellow
  const fg = '#111827' // Deep Charcoal
  const border = '#111827'

  const haloHtml = isOnTrip
    ? `<span style="
        position:absolute;
        inset:-5px;
        border-radius:12px;
        border:2px solid #F59E0B;
        opacity:0.6;
        pointer-events:none;
        animation: sr-pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
      "></span>`
    : ''

  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
        <div style="
          position:relative;
          display:inline-flex;
          align-items:center;
          gap:6px;
          padding:6px 12px;
          border-radius:24px;
          background:${bg};
          color:${fg};
          border:2px solid ${border};
          font-family:'Inter',system-ui,sans-serif;
          font-variant-numeric:tabular-nums;
          font-weight:800;
          font-size:12px;
          line-height:1;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
          white-space:nowrap;
        ">
          ${haloHtml}
          ${BUS_SVG}
          <span>${label}</span>
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -18],
  })
}

/**
 * Shared numbered circular stop pin for live & replay maps.
 * Clean white circle with dark border (per reference image).
 * Child's stop is highlighted in amber gold with a star.
 */
export const createStopIcon = (
  number,
  isChildStop = false,
  isSchool = false,
  accentColor = '#111827'
) => {
  const safeNum = escapeHtml(number)
  let bg = '#FFFFFF'
  let fg = '#111827'
  let border = '#111827'
  let content = safeNum
  let size = 26
  let haloHtml = ''
  let boxShadow = '0 2px 8px rgba(0,0,0,0.12)'

  if (isChildStop) {
    bg = '#F59E0B' // Solar Amber
    fg = '#FFFFFF'
    border = '#111827'
    content = '★'
    size = 30
    boxShadow = '0 4px 14px rgba(245, 158, 11, 0.4)'
    haloHtml = `<span style="
      position:absolute;
      inset:-4px;
      border-radius:9999px;
      border:2px solid #F59E0B;
      opacity:0.75;
      pointer-events:none;
      animation: sr-pulse-ring 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    "></span>`
  } else if (isSchool) {
    bg = '#10B981' // Emerald School Terminal
    fg = '#FFFFFF'
    border = '#065F46'
    content = '🏫'
    size = 30
    boxShadow = '0 4px 14px rgba(16, 185, 129, 0.35)'
  }

  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
        ${haloHtml}
        <div style="
          width:${size}px;
          height:${size}px;
          border-radius:9999px;
          background:${bg};
          color:${fg};
          border:2px solid ${border};
          display:flex;
          align-items:center;
          justify-content:center;
          font-family:'Inter',system-ui,sans-serif;
          font-variant-numeric:tabular-nums;
          font-weight:800;
          font-size:${isChildStop || isSchool ? '13px' : '11px'};
          line-height:1;
          box-shadow:${boxShadow};
        ">
          ${content}
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -size / 2 - 4],
  })
}

/**
 * Child Home Stop Icon
 */
export const createChildHomeIcon = () => {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
        <div style="
          width:32px;
          height:32px;
          border-radius:9999px;
          background:#F59E0B;
          color:#FFFFFF;
          border:2px solid #111827;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:14px;
          box-shadow: 0 4px 12px rgba(245, 158, 11, 0.4);
        ">
          ★
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -20],
  })
}

/**
 * Incident / Alert Pin Icon for Trip Replay
 */
export const createAlertMarkerIcon = (type = 'alert') => {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);">
        <div style="
          width:28px;
          height:28px;
          border-radius:9999px;
          background:#EF4444;
          color:#FFFFFF;
          border:2px solid #FFFFFF;
          display:flex;
          align-items:center;
          justify-content:center;
          font-size:12px;
          font-weight:bold;
          box-shadow: 0 4px 10px rgba(239, 68, 68, 0.4);
        ">
          !
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -18],
  })
}
