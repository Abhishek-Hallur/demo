import React, { useCallback, useEffect, useRef, useState } from 'react'
import axios from 'axios'
import jsQR from 'jsqr'
import { toast } from 'react-toastify'
import {
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  QrCode,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { normalizeId } from '../../utils/trackingHelpers'

const STATUS_BADGES = {
  waiting: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  boarded: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  deboarded: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
}

/**
 * QrScannerModal — Driver boarding/deboarding modal with Camera, Upload QR, and Quick Tap modes.
 */
const QrScannerModal = ({
  isOpen,
  onClose,
  students = [],
  currentLat = null,
  currentLng = null,
  onBoardingSuccess,
}) => {
  const [mode, setMode] = useState('camera')
  const [cameraError, setCameraError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const rafRef = useRef(null)
  const lastScanRef = useRef({ text: '', at: 0 })
  const submittingRef = useRef(false)
  const coordsRef = useRef({ currentLat, currentLng })

  useEffect(() => {
    coordsRef.current = { currentLat, currentLng }
  }, [currentLat, currentLng])

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const submitBoarding = useCallback(
    async ({ qrData, studentId, action = 'toggle' }) => {
      if (submittingRef.current) return
      try {
        submittingRef.current = true
        setSubmitting(true)
        const { currentLat: lat, currentLng: lng } = coordsRef.current
        const res = await axios.post('/api/driver/boarding', {
          qrData,
          studentId,
          action,
          lat: typeof lat === 'number' ? lat : undefined,
          lng: typeof lng === 'number' ? lng : undefined,
        })

        const payload = res.data?.data ?? res.data
        const updatedStudent = payload?.student || payload
        const statusWord =
          updatedStudent?.boardingStatus === 'boarded'
            ? 'boarded'
            : updatedStudent?.boardingStatus === 'deboarded'
            ? 'deboarded'
            : 'updated'
        const msg = `${updatedStudent?.name || 'Student'} marked as ${statusWord}`

        setFeedback({ ok: true, message: msg })
        toast.success(msg)

        if (onBoardingSuccess && updatedStudent) {
          onBoardingSuccess(updatedStudent)
        }
      } catch (err) {
        const errMsg = err.response?.data?.message || 'Failed to record boarding'
        setFeedback({ ok: false, message: errMsg })
        toast.error(errMsg)
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [onBoardingSuccess]
  )

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      stopCamera()
      return undefined
    }

    let cancelled = false

    const startCamera = async () => {
      setCameraError('')
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API unavailable. Use Upload QR or Quick tap')
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        const scanFrame = () => {
          if (cancelled) return
          const video = videoRef.current
          const canvas = canvasRef.current

          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            const width = video.videoWidth
            const height = video.videoHeight
            if (width > 0 && height > 0) {
              canvas.width = width
              canvas.height = height
              const ctx = canvas.getContext('2d', { willReadFrequently: true })
              ctx.drawImage(video, 0, 0, width, height)
              const imageData = ctx.getImageData(0, 0, width, height)
              const decoded = jsQR(imageData.data, width, height, {
                inversionAttempts: 'dontInvert',
              })

              if (decoded?.data) {
                const now = Date.now()
                const sameAsRecent =
                  decoded.data === lastScanRef.current.text &&
                  now - lastScanRef.current.at < 3000

                if (!sameAsRecent && !submittingRef.current) {
                  lastScanRef.current = { text: decoded.data, at: now }
                  submitBoarding({ qrData: decoded.data, action: 'toggle' })
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(scanFrame)
        }

        rafRef.current = requestAnimationFrame(scanFrame)
      } catch (err) {
        setCameraError(
          err.name === 'NotAllowedError'
            ? 'Camera permission denied. Use Upload QR or Quick tap'
            : 'No camera detected. Use Upload QR or Quick tap'
        )
      }
    }

    startCamera()

    return () => {
      cancelled = true
      stopCamera()
    }
  }, [isOpen, mode, stopCamera, submitBoarding])

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const imageUrl = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      try {
        const canvas = canvasRef.current || document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, img.width, img.height)
        const decoded = jsQR(imageData.data, img.width, img.height)

        if (decoded?.data) {
          submitBoarding({ qrData: decoded.data, action: 'toggle' })
        } else {
          const msg = 'No valid QR code found in the selected image'
          setFeedback({ ok: false, message: msg })
          toast.error(msg)
        }
      } finally {
        URL.revokeObjectURL(imageUrl)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(imageUrl)
      toast.error('Could not read the uploaded image file')
    }

    img.src = imageUrl
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[1000] bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div className="bg-white border border-gray-200 rounded-3xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center border border-teal-500/30">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-gray-900 tracking-tight">
                Student Boarding Verification
              </h2>
              <p className="text-xs text-gray-500">Scan QR badge or tap student manifest</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-900 p-2 rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setMode('camera')}
            className={`h-10 flex items-center justify-center gap-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
              mode === 'camera'
                ? 'bg-teal-600 text-white border-teal-500 shadow-subtle'
                : 'bg-gray-50 text-gray-500 border-gray-200 hover:text-gray-900'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Camera</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`h-10 flex items-center justify-center gap-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
              mode === 'upload'
                ? 'bg-teal-600 text-white border-teal-500 shadow-subtle'
                : 'bg-gray-50 text-gray-500 border-gray-200 hover:text-gray-900'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Upload QR</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('list')}
            className={`h-10 flex items-center justify-center gap-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
              mode === 'list'
                ? 'bg-teal-600 text-white border-teal-500 shadow-subtle'
                : 'bg-gray-50 text-gray-500 border-gray-200 hover:text-gray-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Manifest ({students.length})</span>
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2.5 border ${
              feedback.ok
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/15 border-red-500/30 text-red-300'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" strokeWidth={2} />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 text-red-400" strokeWidth={2} />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        {/* Mode 1: Camera Scanner */}
        {mode === 'camera' && (
          <div className="space-y-3">
            {cameraError ? (
              <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-center space-y-3">
                <Camera className="w-8 h-8 text-gray-400 mx-auto" strokeWidth={1.5} />
                <p className="text-xs text-gray-600 font-medium">{cameraError}</p>
                <div className="flex justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setMode('upload')}
                    className="h-10 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-subtle transition-all"
                  >
                    Upload QR image
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('list')}
                    className="h-10 px-4 rounded-xl bg-white hover:bg-white/[0.06] text-gray-700 text-xs font-semibold border border-gray-200 transition-all"
                  >
                    Quick tap manifest
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative rounded-2xl overflow-hidden bg-gray-50 border border-gray-200 aspect-video">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-teal-400 rounded-3xl shadow-[0_0_0_9999px_rgba(8,12,21,0.65)]" />
                </div>
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-gray-50/95 border border-gray-200 text-white text-xs px-3.5 py-1.5 rounded-full font-medium shadow-2xl">
                  {submitting ? 'Recording Boarding...' : 'Point camera at student QR transit pass'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Upload QR Image */}
        {mode === 'upload' && (
          <div className="bg-gray-50 border border-dashed border-white/[0.16] rounded-2xl p-7 text-center space-y-3.5">
            <ImageIcon className="w-8 h-8 text-teal-400 mx-auto opacity-80" strokeWidth={1.5} />
            <div>
              <p className="text-gray-900 ">Upload student QR image</p>
              <p className="text-xs text-gray-500 mt-1">
                Select a PNG or JPG QR pass generated from the SafeRide dispatch console
              </p>
            </div>
            <label className="text-gray-900 font-semibold text-xs cursor-pointer transition-all shadow-subtle hover:shadow-sm">
              <ImageIcon className="w-4 h-4" />
              <span>{submitting ? 'Scanning Image...' : 'Choose QR Image'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={submitting}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Mode 3: Quick Tap Student List */}
        {mode === 'list' && (
          <div className="overflow-y-auto space-y-2 pr-1 max-h-72 scrollbar-thin">
            {students.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-8">
                No students assigned to this bus yet.
              </p>
            ) : (
              students.map((st) => {
                const stId = normalizeId(st)
                const status = st.boardingStatus || 'waiting'
                return (
                  <div
                    key={stId}
                    className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 flex items-center justify-between gap-3 hover:border-white/[0.15] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-white truncate">
                          {st.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize border ${
                            STATUS_BADGES[status] || STATUS_BADGES.waiting
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 truncate font-mono tabular-nums mt-0.5">
                        {st.rollNumber} · {st.stopId?.name || 'Assigned Stop'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {status === 'waiting' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitBoarding({ studentId: stId, action: 'board' })}
                          className="h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold shadow-subtle transition-all"
                        >
                          Mark Boarded
                        </button>
                      )}
                      {status === 'boarded' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitBoarding({ studentId: stId, action: 'deboard' })}
                          className="h-9 px-3.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                        >
                          Mark Deboarded
                        </button>
                      )}
                      {status === 'deboarded' && (
                        <span className="text-xs text-emerald-400 font-semibold px-2">Safely Deboarded</span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default QrScannerModal
