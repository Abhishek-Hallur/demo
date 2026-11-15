import React, { useEffect } from 'react'
import { Download, Printer, QrCode, X } from 'lucide-react'
import { escapeHtml } from '../../utils/trackingHelpers'

/**
 * QrModal — Displays a student's generated QR code image with PNG download and Print ID Card.
 * Adheres to SafeRide transportation and child-safety visual identity.
 */
const QrModal = ({ qrData, onClose }) => {
  useEffect(() => {
    if (!qrData) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [qrData, onClose])

  if (!qrData) return null

  const handleDownload = () => {
    const link = document.createElement('a')
    link.href = qrData.qrCode
    link.download = `SafeRide-QR-${qrData.rollNumber || qrData.name || 'student'}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handlePrintIdCard = () => {
    let iframe = document.getElementById('saferide-print-iframe')
    if (!iframe) {
      iframe = document.createElement('iframe')
      iframe.id = 'saferide-print-iframe'
      iframe.style.position = 'fixed'
      iframe.style.right = '0'
      iframe.style.bottom = '0'
      iframe.style.width = '0'
      iframe.style.height = '0'
      iframe.style.border = '0'
      iframe.style.visibility = 'hidden'
      document.body.appendChild(iframe)
    }

    const safeName = escapeHtml(qrData.name || 'Student')
    const safeRoll = escapeHtml(qrData.rollNumber || '—')
    const safeGrade = escapeHtml(qrData.grade || '—')
    const safeBus = escapeHtml(qrData.busNumber || 'Assigned bus')
    const safeStop = escapeHtml(qrData.stopName || 'Assigned stop')
    const safeQrSrc = String(qrData.qrCode || '').replace(/"/g, '&quot;')

    const doc = iframe.contentWindow.document
    doc.open()
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>SafeRide ID Card - ${safeName}</title>
          <style>
            body {
              margin: 0;
              padding: 24px;
              font-family: 'Inter', system-ui, -apple-system, sans-serif;
              background: #07090e;
              display: flex;
              justify-content: center;
            }
            .card {
              width: 340px;
              background: #131826;
              color: #f8fafc;
              border: 1px solid rgba(255, 255, 255, 0.12);
              border-radius: 18px;
              overflow: hidden;
              box-shadow: 0 16px 36px -6px rgba(0, 0, 0, 0.75), 0 0 24px rgba(37, 99, 235, 0.2);
            }
            .header {
              background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
              color: #ffffff;
              padding: 16px 20px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              font-weight: 700;
              font-size: 15px;
              box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
            }
            .subtitle {
              font-size: 11px;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              opacity: 0.95;
            }
            .body {
              padding: 22px;
              text-align: center;
            }
            .qr-box {
              background: #ffffff;
              display: inline-block;
              padding: 14px;
              border-radius: 14px;
              margin-bottom: 16px;
              box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
            }
            .qr-box img {
              width: 190px;
              height: 190px;
              display: block;
            }
            .name {
              font-size: 19px;
              font-weight: 800;
              margin: 0 0 4px;
              color: #ffffff;
              letter-spacing: -0.02em;
            }
            .roll {
              color: #60a5fa;
              font-size: 13px;
              font-family: ui-monospace, monospace;
              font-weight: 700;
              margin-bottom: 14px;
            }
            .meta {
              background: #1a2236;
              border: 1px solid rgba(255, 255, 255, 0.08);
              border-radius: 12px;
              padding: 12px 14px;
              text-align: left;
              font-size: 12px;
              line-height: 1.7;
            }
            .meta span {
              color: #94a3b8;
            }
            @media print {
              body { background: #ffffff; padding: 0; }
              .card { -webkit-print-color-adjust: exact; print-color-adjust: exact; border: 1px solid #cbd5e1; }
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <span>SafeRide</span>
              <span class="subtitle">Student Transit Pass</span>
            </div>
            <div class="body">
              <div class="qr-box">
                <img src="${safeQrSrc}" alt="Student QR" />
              </div>
              <h1 class="name">${safeName}</h1>
              <div class="roll">Roll no: ${safeRoll}</div>
              <div class="meta">
                <div><span>Grade:</span> <strong>${safeGrade}</strong></div>
                <div><span>Bus:</span> <strong>${safeBus}</strong></div>
                <div><span>Stop:</span> <strong>${safeStop}</strong></div>
              </div>
            </div>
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

  return (
    <div
      className="fixed inset-0 z-[1000] bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="bg-white border border-gray-200 rounded-3xl max-w-sm w-full p-7 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/25">
              <QrCode className="w-5 h-5" />
            </div>
            <h3 className="text-gray-900 tracking-tight">
              Student Boarding Pass
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 p-2 rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-teal-400"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-white rounded-2xl p-4 flex items-center justify-center shadow-subtle">
          <img
            src={qrData.qrCode}
            alt={`QR code for ${qrData.name}`}
            className="w-56 h-56 object-contain"
          />
        </div>

        <div className="text-center space-y-1">
          <div className="font-bold text-white text-base">{qrData.name}</div>
          <div className="text-xs text-gray-600">
            Roll no:{' '}
            <span className="text-teal-400 font-mono font-semibold">{qrData.rollNumber}</span>
            {qrData.grade ? ` · Grade ${qrData.grade}` : ''}
          </div>
          {(qrData.busNumber || qrData.stopName) && (
            <div className="text-xs text-gray-500 font-medium">
              {qrData.busNumber || 'Bus'} · {qrData.stopName || 'Stop'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-gray-200">
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 flex items-center justify-center gap-2 bg-gray-50 hover:bg-white/[0.06] border border-gray-200 text-white font-semibold rounded-xl text-xs transition-colors focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <Download className="w-4 h-4 text-gray-600" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={handlePrintIdCard}
            className="h-11 flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl text-xs transition-all shadow-subtle hover:shadow-sm focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            <Printer className="w-4 h-4" />
            <span>Print ID Card</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default QrModal
