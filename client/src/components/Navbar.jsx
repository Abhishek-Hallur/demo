import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Bus, User, Settings, Wifi, WifiOff, Palette, Check, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useSocketConnected } from '../context/SocketContext'
import { useTheme } from '../context/ThemeContext'
import ProfileModal from './ProfileModal'

/**
 * Navbar — Velvet obsidian top bar with God-Tier Accent Switcher and live telemetry status.
 */
const Navbar = () => {
  const { user, logout } = useAuth()
  const isSocketConnected = useSocketConnected()
  const { accent, setAccent, presets, currentPreset } = useTheme()
  const navigate = useNavigate()
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [showThemeMenu, setShowThemeMenu] = useState(false)
  const themeMenuRef = useRef(null)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  // Click outside listener for theme menu
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setShowThemeMenu(false)
      }
    }
    if (showThemeMenu) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showThemeMenu])

  return (
    <>
      <nav className="h-14 bg-ink-deep border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 z-40 relative">
        {/* ── Brand / Wordmark ───────────────────────────────────────────────── */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-card btn-primary-gradient">
            <Bus className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </div>
          <span className="text-ink-primary font-bold text-base tracking-tight">
            Safe<span className="text-teal-400">Ride</span>
          </span>
          <span className="text-[10px] font-mono tracking-wider uppercase px-2 py-0.5 rounded bg-white/[0.06] text-ink-secondary ml-1 hidden md:inline-block">
            Transit Console
          </span>
        </div>

        {/* ── Live Connection, Theme Switcher & User Controls ────────────────── */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* God-Tier Dynamic Theme Accent Switcher */}
          <div className="relative" ref={themeMenuRef}>
            <button
              type="button"
              onClick={() => setShowThemeMenu((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-slate-300 hover:text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              title="Change God-Tier Accent Colorway"
              aria-label="Theme Accent Selector"
              aria-expanded={showThemeMenu}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm transition-transform duration-200"
                style={{
                  backgroundColor: currentPreset.colorHex,
                  boxShadow: `0 0 8px ${currentPreset.colorHex}`,
                }}
              />
              <span className="hidden sm:inline font-medium text-[11px] tracking-wide">
                {currentPreset.name.split(' ')[1] || currentPreset.name}
              </span>
              <Sparkles className="w-3 h-3 text-teal-400 opacity-80" />
            </button>

            {/* Dropdown Menu */}
            {showThemeMenu && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-navy-surface border border-white/[0.12] shadow-modal py-2 z-50 animate-in fade-in zoom-in-95 duration-150 backdrop-blur-md">
                <div className="px-3.5 py-2 border-b border-white/[0.08]">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    God-Tier Colorway
                  </div>
                  <div className="text-[10px] text-slate-500">Instant UI aesthetic shift</div>
                </div>

                <div className="p-1.5 space-y-1">
                  {presets.map((preset) => {
                    const isSelected = accent === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setAccent(preset.id)
                          setShowThemeMenu(false)
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all text-left ${
                          isSelected
                            ? 'bg-white/[0.08] text-white font-semibold'
                            : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{
                              backgroundColor: preset.colorHex,
                              boxShadow: isSelected ? `0 0 10px ${preset.colorHex}` : 'none',
                            }}
                          />
                          <div className="truncate">
                            <div>{preset.name}</div>
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Socket Connection Status */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono tabular-nums border ${
              isSocketConnected
                ? 'bg-status-ok-subtle text-status-ok border-status-ok/30'
                : 'bg-status-warn-subtle text-status-warn border-status-warn/30'
            }`}
            title={isSocketConnected ? 'Live real-time socket connected' : 'Reconnecting to real-time server'}
          >
            {isSocketConnected ? (
              <>
                <span className="w-2 h-2 rounded-full bg-status-ok animate-pulse shadow-glow-emerald" />
                <span className="hidden sm:inline">Live</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 text-status-warn" />
                <span className="hidden sm:inline">Reconnecting</span>
              </>
            )}
          </div>

          {user && (
            <>
              {/* Profile & Settings Trigger */}
              <button
                type="button"
                onClick={() => setShowProfileModal(true)}
                className="flex items-center gap-2 text-ink-secondary hover:text-ink-primary transition-colors text-sm px-2.5 py-1.5 rounded-lg hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-teal-500"
                title="Account Settings & Appearance"
                aria-label="Account Settings"
              >
                <div className="w-6 h-6 rounded-full bg-teal-500/20 text-teal-400 flex items-center justify-center text-xs font-semibold">
                  {user.name ? user.name[0].toUpperCase() : 'U'}
                </div>
                <span className="text-ink-primary text-sm hidden sm:block truncate max-w-[130px]">
                  {user.name}
                </span>
                <span className="font-mono text-[11px] text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded capitalize shrink-0 hidden sm:inline-block">
                  {user.role}
                </span>
              </button>

              {/* Logout button */}
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 text-ink-secondary hover:text-red-400 transition-colors text-sm shrink-0 px-2.5 py-1.5 rounded-lg hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-teal-500"
                title="Sign out of SafeRide"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" strokeWidth={1.75} />
                <span className="hidden md:inline">Sign out</span>
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </>
  )
}

export default Navbar
