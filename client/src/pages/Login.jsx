import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Bus,
  Eye,
  EyeOff,
  AlertCircle,
  Shield,
  Navigation,
  User,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'react-toastify'
import { useAuth } from '../context/AuthContext'

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true'

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@saferide.com', icon: Shield, roleDesc: 'Fleet operations & dispatch' },
  { label: 'Bus Driver', email: 'driver@saferide.com', icon: Navigation, roleDesc: 'Route console & boarding' },
  { label: 'Parent', email: 'parent@saferide.com', icon: User, roleDesc: 'Real-time child bus tracking' },
]

/**
 * Login page — Uber/Rapido-style split layout.
 * Left: white panel with branding + form.
 * Right: warm off-white panel with animated route graphic.
 */
const Login = () => {
  const navigate = useNavigate()
  const { login } = useAuth()

  const [formData, setFormData] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const handleChange = (e) => {
    setErrorMsg('')
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isLoading) return

    setIsLoading(true)
    setErrorMsg('')

    try {
      const decoded = await login(formData.email, formData.password)
      toast.success(`Welcome back, ${decoded.name || 'User'}`)
      navigate(`/${decoded.role}/dashboard`, { replace: true })
    } catch (err) {
      const message =
        err?.response?.data?.message || 'Sign in failed. Check your credentials.'
      setErrorMsg(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const fillAccount = (email) => {
    setErrorMsg('')
    setFormData({ email, password: 'SafeRide@123' })
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ── Left Panel ── */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 lg:px-16 bg-white">
        <div className="w-full max-w-sm mx-auto">
          {/* Logo & back link */}
          <div className="flex items-center justify-between mb-10">
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center">
                <Bus className="w-5 h-5 text-white" strokeWidth={2.2} />
              </div>
              <span className="text-base font-bold text-gray-900">SafeRide</span>
            </Link>
            <Link to="/" className="text-xs text-gray-400 hover:text-gray-700 transition-colors">
              ← Back to home
            </Link>
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight mb-1">
              Sign in to your portal
            </h1>
            <p className="text-sm text-gray-500">
              School Bus Tracking &amp; Safety System
            </p>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 mb-6 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{errorMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-gray-700 mb-1.5"
              >
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={handleChange}
                placeholder="name@saferide.com"
                className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 focus:outline-none transition-all"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-gray-700"
                >
                  Password
                </label>
                <span className="text-[11px] text-gray-400 font-mono">Default: SafeRide@123</span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-gray-200 bg-white px-4 pr-11 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 h-11 w-full bg-gray-900 text-white font-semibold rounded-xl text-sm hover:bg-gray-800 disabled:opacity-60 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Accounts */}
          {SHOW_DEMO_ACCOUNTS && (
            <div className="mt-8 pt-6 border-t border-gray-100 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Quick demo access</span>
                <span className="text-gray-400 font-mono">1-click fill</span>
              </div>

              <div className="space-y-2">
                {DEMO_ACCOUNTS.map(({ label, email, icon: Icon, roleDesc }) => {
                  const isCurrent = formData.email === email
                  return (
                    <button
                      key={email}
                      type="button"
                      onClick={() => fillAccount(email)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all text-xs group min-h-[48px] ${
                        isCurrent
                          ? 'bg-gray-900 border-gray-900 text-white'
                          : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? 'bg-white/20 text-white'
                              : 'bg-gray-100 text-gray-500 group-hover:bg-gray-200'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className={`font-semibold ${isCurrent ? 'text-white' : 'text-gray-900'}`}>{label}</div>
                          <div className={`text-[11px] ${isCurrent ? 'text-white/70' : 'text-gray-400'}`}>{roleDesc}</div>
                        </div>
                      </div>
                      <div className={`text-right shrink-0 font-mono text-[11px] ${isCurrent ? 'text-white/70' : 'text-gray-400'}`}>
                        {email.split('@')[0]}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <p className="text-center text-gray-400 text-[11px] mt-6 leading-relaxed">
            Role-based access control active. Transportation staff and verified guardians only.
          </p>
        </div>
      </div>

      {/* ── Right Panel (desktop only) ── */}
      <div className="hidden lg:flex flex-1 bg-gray-50 border-l border-gray-200 items-center justify-center relative overflow-hidden">
        {/* Decorative grid */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: 'linear-gradient(#E5E7EB 1px, transparent 1px), linear-gradient(90deg, #E5E7EB 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <div className="relative z-10 max-w-sm mx-auto px-6 text-center">
          {/* Main card */}
          <div className="bg-white border border-gray-200 rounded-3xl p-8 shadow-sm mb-6">
            <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4 text-left">
              Live Route · BUS-101
            </div>
            {/* Animated SVG */}
            <svg viewBox="0 0 280 200" className="w-full mb-4" fill="none">
              <path
                d="M 20 170 Q 70 110 140 90 Q 210 70 260 30"
                stroke="#E5E7EB"
                strokeWidth="3"
                strokeDasharray="8 6"
                fill="none"
              />
              <path
                d="M 20 170 Q 70 110 140 90 Q 210 70 260 30"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="8 6"
                fill="none"
                style={{ animation: 'routeDash 1.5s linear infinite' }}
              />
              {[
                { cx: 20, cy: 170 },
                { cx: 85, cy: 118 },
                { cx: 155, cy: 87 },
                { cx: 260, cy: 30 },
              ].map(({ cx, cy }, i) => (
                <g key={i}>
                  <circle cx={cx} cy={cy} r="7" fill="white" stroke="#E5E7EB" strokeWidth="2" />
                  <circle cx={cx} cy={cy} r="3.5" fill={i === 3 ? '#10B981' : '#D1D5DB'} />
                </g>
              ))}
              <circle r="9" fill="#F59E0B" stroke="white" strokeWidth="2.5">
                <animateMotion
                  dur="4s"
                  repeatCount="indefinite"
                  path="M 20 170 Q 70 110 140 90 Q 210 70 260 30"
                />
              </circle>
            </svg>
            <div className="flex items-center justify-between">
              <div className="text-left">
                <div className="text-xs text-gray-400">South-Central Loop</div>
                <div className="text-sm font-bold text-gray-900">On route · ETA 8 min</div>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-full text-xs font-semibold text-green-700">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                Live
              </div>
            </div>
          </div>

          <h2 className="text-xl font-extrabold text-gray-900 mb-2">
            Where is my child's bus?
          </h2>
          <p className="text-sm text-gray-500 leading-relaxed">
            Real-time GPS tracking and instant safety alerts for every school day.
          </p>
        </div>
      </div>
    </div>
  )
}

export default Login
